import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { RowDataPacket, OkPacket } from 'mysql2';

export type ElectricityBody = {
  rental_id: number;
  previous_reading: number;
  current_reading: number;
  rate: number;
  reading_date: string;
};

// consumption and amount are always computed, so they can never disagree with the readings
const SELECT_BILLS = `
  SELECT e.bill_id, e.rental_id, r.room_id, r.id, e.previous_reading, e.current_reading, e.rate,
         DATE_FORMAT(e.reading_date, '%Y-%m-%d') AS reading_date,
         e.current_reading - e.previous_reading AS consumption,
         ROUND((e.current_reading - e.previous_reading) * e.rate, 2) AS amount
  FROM electricity e
  JOIN rent r ON r.rental_id = e.rental_id`;
const NEWEST_FIRST = 'ORDER BY e.reading_date DESC, e.bill_id DESC';

@Injectable()
export class ElectricityService {
  constructor(private db: DatabaseService) {}

  private pool = () => this.db.getPool();

  async getAll() {
    const [rows] = await this.pool().execute<RowDataPacket[]>(`${SELECT_BILLS} ${NEWEST_FIRST}`);
    return rows;
  }

  async getByUser(userId: number) {
    const [rows] = await this.pool().execute<RowDataPacket[]>(
      `${SELECT_BILLS} WHERE r.id = ? ${NEWEST_FIRST}`,
      [userId],
    );
    return rows;
  }

  async findById(billId: number) {
    const [rows] = await this.pool().execute<RowDataPacket[]>(`${SELECT_BILLS} WHERE e.bill_id = ?`, [billId]);
    if (!rows[0]) throw new NotFoundException('Electricity bill not found');
    return rows[0];
  }

  async create(body: ElectricityBody) {
    const [result] = await this.pool().execute<OkPacket>(
      `INSERT INTO electricity (rental_id, previous_reading, current_reading, rate, reading_date)
       VALUES (?, ?, ?, ?, ?)`,
      await this.toValues(body),
    );
    return this.findById(result.insertId);
  }

  async update(billId: number, body: ElectricityBody) {
    await this.pool().execute(
      `UPDATE electricity
       SET rental_id = ?, previous_reading = ?, current_reading = ?, rate = ?, reading_date = ?
       WHERE bill_id = ?`,
      [...(await this.toValues(body)), billId],
    );
    return this.findById(billId);
  }

  async remove(billId: number) {
    const [res] = await this.pool().execute<OkPacket>('DELETE FROM electricity WHERE bill_id = ?', [billId]);
    return res.affectedRows > 0;
  }

  private async toValues(body: ElectricityBody) {
    const numbers = [body.previous_reading, body.current_reading, body.rate];
    if (numbers.some((n) => typeof n !== 'number' || !Number.isFinite(n) || n < 0)) {
      throw new BadRequestException('Readings and rate must be numbers that are 0 or higher');
    }
    if (body.current_reading < body.previous_reading) {
      throw new BadRequestException('Current reading cannot be lower than the previous reading');
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(body.reading_date ?? '')) {
      throw new BadRequestException('Reading date is required');
    }
    const [rents] = await this.pool().execute<RowDataPacket[]>(
      'SELECT rental_id FROM rent WHERE rental_id = ?',
      [Number(body.rental_id) || 0],
    );
    if (!rents[0]) throw new BadRequestException('Please choose an existing rental');

    return [rents[0].rental_id, ...numbers, body.reading_date];
  }
}
