import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { RowDataPacket, OkPacket } from 'mysql2';
import * as bcrypt from 'bcryptjs';

@Injectable()
export class RentService {
  constructor(private db: DatabaseService) {}

  private pool = () => this.db.getPool();

  async createRental(room_id: string, rate: number, id: number, due_date: string | null = null) {
    const [result] = await this.pool().execute<OkPacket>(
      'INSERT INTO rent (room_id, rate, id, due_date) VALUES (?, ?, ?, ?)',
      [room_id, rate, id, due_date],
    );
    return { rental_id: result.insertId, room_id, rate, id, due_date };
  }

  async findByRoomId(room_id: string) {
    const [rows] = await this.pool().execute<RowDataPacket[]>(
      'SELECT rental_id, room_id, rate, id, due_date, created_at FROM rent WHERE room_id = ?',
      [room_id],
    );
    return rows[0];
  }

  async findById(id: number) {
    const [rows] = await this.pool().execute<RowDataPacket[]>(
      'SELECT rental_id, room_id, rate, id, due_date, created_at FROM rent WHERE rental_id = ?',
      [id],
    );
    return rows[0];
  }

  async getAll() {
    const [rows] = await this.pool().execute<RowDataPacket[]>(
      'SELECT rental_id, room_id, rate, id, due_date, created_at FROM rent',
    );
    return rows;
  }

  async updateRental(id: number, partial: { room_id?: string; rate?: number; id?: number; due_date?: string | null }) {
    const fields: string[] = [];
    const values: any[] = [];
    if (partial.room_id) {
      fields.push('room_id = ?');
      values.push(partial.room_id);
    }
    if (partial.rate !== undefined) {
      fields.push('rate = ?');
      values.push(partial.rate);
    }
    if (partial.id) {
      fields.push('id = ?');
      values.push(partial.id);
    }
    // null clears the due date; leaving it out keeps the saved one
    if (partial.due_date !== undefined) {
      fields.push('due_date = ?');
      values.push(partial.due_date);
    }
    if (fields.length === 0) return await this.findById(id);
    values.push(id);
    const sql = `UPDATE rent SET ${fields.join(', ')} WHERE rental_id = ?`;
    await this.pool().execute(sql, values);
    return await this.findById(id);
  }

  async deleteRental(id: number) {
    try {
      const [res] = await this.pool().execute<OkPacket>('DELETE FROM rent WHERE rental_id = ?', [id]);
      return res.affectedRows > 0;
    } catch (err: any) {
      if (err?.code === 'ER_ROW_IS_REFERENCED_2') {
        throw new ConflictException('This rental still has electricity bills. Delete those bills first.');
      }
      throw err;
    }
  }

  async setRefreshToken(id: number, refreshToken: string | null) {
    await this.pool().execute('UPDATE rental SET refresh_token = ? WHERE id = ?', [refreshToken, id]);
  }

  async findByRefreshToken(refreshToken: string) {
    const [rows] = await this.pool().execute<RowDataPacket[]>(
      'SELECT id, room_id, rate FROM rental WHERE refresh_token = ?',
      [refreshToken],
    );
    return rows[0];
  }
}
