import { describe, expect, it } from 'vitest';
import { buildAnswerParts, getQuestionAnswerOptions, questionContentParts } from '../features/exams/questionContent';

describe('chuỗi nội dung câu hỏi và đáp án', () => {
  it('loại phần nối tiếp khỏi danh sách đáp án và sắp theo nhãn import', () => {
    const first = { id: 'a', nextContent: 'img', meta: { importOptionLabel: 'A' } };
    const second = { id: 'b', meta: { importOptionLabel: 'B' } };
    expect(getQuestionAnswerOptions({ answers: [second, { id: 'img' }, first] })).toEqual([first, second]);
    expect(getQuestionAnswerOptions({ answers: first })).toEqual([first]);
  });

  it('sắp đáp án theo orderNo và createdAt khi không có nhãn', () => {
    const first = { id: 'a', orderNo: 1, createdAt: '2025-01-01' };
    const second = { id: 'b', orderNo: 1, createdAt: '2025-01-02' };
    const third = { id: 'c', orderNo: 2 };
    expect(getQuestionAnswerOptions({ answers: [third, second, first] })).toEqual([first, second, third]);
  });

  it('ghép chuỗi đáp án tới điểm cuối, liên kết thiếu hoặc vòng lặp', () => {
    const a = { id: 'a', nextContent: 'b' };
    const b = { id: 'b', nextContent: 'a' };
    expect(buildAnswerParts(a, new Map([[a.id, a], [b.id, b]]))).toEqual([a, b]);
    expect(buildAnswerParts(a, new Map())).toEqual([a]);
  });

  it('ưu tiên chain câu hỏi và giữ được nội dung kiểu cũ', () => {
    const image = { id: 'img', contentType: 'IMAGE', content: 'uploads/hinh.png' };
    const text = { id: 'q', contentType: 'TEXT', content: 'Nội dung', nextContentDetails: image };
    expect(questionContentParts(text)).toEqual([text, image]);
    expect(questionContentParts({ ...text, chain: [image] })).toEqual([image]);
  });
});
