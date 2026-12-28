import * as XLSX from 'xlsx'
import { DIFFICULTY_LEVELS, QUESTION_TYPES } from '@/config/constants'
import type {
  ParsedExamExcelRow,
  ParsedQuestionBankGroup,
  ParsedQuestionBankResult,
  Question,
  QuestionImportError,
  Subject,
  Topic,
} from '@/types/question'

function normalizeHeader(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toUpperCase()
    .replace(/[-\s]+/g, '_')
}

function normalizeString(value: unknown): string {
  return String(value ?? '').trim()
}

function parseCorrectLetters(raw: string, answerCount: number): Set<string> {
  const tokens = raw
    .toUpperCase()
    .split(/[,;/|\s]+/)
    .map((item) => item.trim())
    .filter(Boolean)

  const valid = new Set<string>()
  const labels = ['A', 'B', 'C', 'D']
  for (const token of tokens) {
    const idx = labels.indexOf(token)
    if (idx !== -1 && idx < answerCount) {
      valid.add(token)
    } else if (/^[1-4]$/.test(token)) {
      const numericLabel = labels[Number(token) - 1]
      if (numericLabel && Number(token) <= answerCount) {
        valid.add(numericLabel)
      }
    }
  }
  return valid
}

export async function parseExamExcelFile(
  file: File,
  subjects: Subject[],
  topicsBySubject: Record<number, Topic[]>,
): Promise<{ rows: ParsedExamExcelRow[]; validCount: number; errorCount: number }> {
  const buffer = await file.arrayBuffer()
  const workbook = XLSX.read(buffer, { type: 'array' })
  const firstSheetName = workbook.SheetNames[0]
  if (!firstSheetName) {
    throw new Error('Tệp Excel không có trang tính (sheet) nào.')
  }

  const sheet = workbook.Sheets[firstSheetName]
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' })
  if (matrix.length < 2) {
    throw new Error('Tệp Excel trống hoặc chưa có dòng dữ liệu câu hỏi.')
  }

  const headers = (matrix[0] ?? []).map(normalizeHeader)
  const colIndex = (name: string) => headers.indexOf(name)

  const requiredCols = ['CONTENT', 'TYPE', 'DIFFICULTY', 'ANSWER_A', 'ANSWER_B', 'CORRECT']
  const missingCols = requiredCols.filter((col) => colIndex(col) === -1)
  if (missingCols.length > 0) {
    throw new Error(`Thiếu cột bắt buộc trong file mẫu: ${missingCols.join(', ')}`)
  }

  const subjectLookup = new Map(subjects.map((s) => [s.name.trim().toLowerCase(), s]))
  const parsedRows: ParsedExamExcelRow[] = []

  for (let i = 1; i < matrix.length; i++) {
    const row = matrix[i] ?? []
    const isEmpty = row.every((cell) => normalizeString(cell) === '')
    if (isEmpty) continue

    const readCol = (name: string) => {
      const idx = colIndex(name)
      return idx >= 0 ? normalizeString(row[idx]) : ''
    }

    const rowNumber = i + 1
    const rawOrder = Number(readCol('ORDER'))
    const orderIndex = Number.isFinite(rawOrder) && rawOrder > 0 ? Math.floor(rawOrder) : parsedRows.length + 1
    const subjectName = readCol('SUBJECT')
    const topicName = readCol('TOPIC')
    const content = readCol('CONTENT')
    const type = readCol('TYPE').toUpperCase() || 'SINGLE'
    const difficulty = readCol('DIFFICULTY').toUpperCase() || 'MEDIUM'
    const rawScore = readCol('SCORE')
    const parsedScore = rawScore ? Number(rawScore) : null
    const explanation = readCol('EXPLANATION')
    const correctRaw = readCol('CORRECT')

    const errors: string[] = []
    if (!content) errors.push('Thiếu nội dung câu hỏi (CONTENT)')

    let matchedSubject = subjectName ? subjectLookup.get(subjectName.toLowerCase()) : undefined
    if (!matchedSubject && subjectName) {
      errors.push(`Không tìm thấy môn học "${subjectName}"`)
    } else if (!subjectName) {
      if (subjects.length === 1) {
        matchedSubject = subjects[0]
      } else {
        errors.push('Thiếu tên môn học (SUBJECT)')
      }
    }

    let matchedTopicId: number | null = null
    if (matchedSubject && topicName) {
      const candidates = topicsBySubject[matchedSubject.id] ?? []
      const topic = candidates.find((t) => t.name.trim().toLowerCase() === topicName.toLowerCase())
      if (topic) matchedTopicId = topic.id
    }

    if (!(QUESTION_TYPES as readonly string[]).includes(type)) {
      errors.push(`Loại câu hỏi không hợp lệ "${type}"`)
    }
    if (!(DIFFICULTY_LEVELS as readonly string[]).includes(difficulty)) {
      errors.push(`Độ khó không hợp lệ "${difficulty}"`)
    }
    if (rawScore && (parsedScore === null || !Number.isFinite(parsedScore) || parsedScore <= 0)) {
      errors.push('Điểm câu hỏi (SCORE) phải là số dương')
    }

    const rawAnswers = [
      { label: 'A', content: readCol('ANSWER_A') },
      { label: 'B', content: readCol('ANSWER_B') },
      { label: 'C', content: readCol('ANSWER_C') },
      { label: 'D', content: readCol('ANSWER_D') },
    ].filter((a) => a.content.length > 0)

    if (rawAnswers.length < (type === 'FILL_BLANK' ? 1 : 2)) {
      errors.push(type === 'FILL_BLANK' ? 'Cần ít nhất 1 đáp án đúng (ANSWER_A)' : 'Cần ít nhất 2 phương án trả lời')
    }

    const correctSet = parseCorrectLetters(correctRaw, 4)
    const answers = rawAnswers.map((item) => ({
      label: item.label,
      content: item.content,
      correct: correctSet.has(item.label),
      explanation: explanation || '',
    }))

    const correctCount = answers.filter((a) => a.correct).length
    if ((type === 'SINGLE' || type === 'TRUE_FALSE') && correctCount !== 1) {
      errors.push(`Câu ${type} phải có đúng 1 đáp án đúng (cột CORRECT)`)
    } else if ((type === 'MULTI' || type === 'FILL_BLANK') && correctCount < 1) {
      errors.push('Phải đánh dấu ít nhất 1 đáp án đúng (cột CORRECT)')
    }

    parsedRows.push({
      rowNumber,
      orderIndex,
      subjectName: matchedSubject?.name ?? subjectName,
      topicName,
      subjectId: matchedSubject?.id ?? null,
      topicId: matchedTopicId,
      content,
      type,
      difficulty,
      score: parsedScore,
      answers,
      errors,
      isValid: errors.length === 0,
    })
  }

  const validCount = parsedRows.filter((r) => r.isValid).length
  return {
    rows: parsedRows,
    validCount,
    errorCount: parsedRows.length - validCount,
  }
}

export function downloadExamImportTemplate(subjects: Subject[]): void {
  const defaultSubject = subjects[0]?.name || 'An toàn thông tin'
  const header = [
    'ORDER',
    'SUBJECT',
    'TOPIC',
    'CONTENT',
    'TYPE',
    'DIFFICULTY',
    'SCORE',
    'ANSWER_A',
    'ANSWER_B',
    'ANSWER_C',
    'ANSWER_D',
    'CORRECT',
    'EXPLANATION',
  ]
  const sampleRows = [
    [
      1,
      defaultSubject,
      '',
      'Cơ chế nào giúp xác thực tính toàn vẹn dữ liệu đề thi sau khi phê duyệt?',
      'SINGLE',
      'EASY',
      0.5,
      'Chữ ký HMAC-SHA256',
      'Mã hóa Base64',
      'Lưu LocalStorage',
      'Nén ZIP',
      'A',
      'Backend ký HMAC-SHA256 cho ExamVersion sau khi kiểm duyệt.',
    ],
    [
      2,
      defaultSubject,
      '',
      'Tài khoản STUDENT được phép làm bài trên cả trình duyệt Web và Android.',
      'TRUE_FALSE',
      'EASY',
      0.5,
      'Đúng',
      'Sai',
      '',
      '',
      'B',
      'STUDENT bị chặn trên Web để đảm bảo Kiosk Mode & Device Binding.',
    ],
  ]

  const refHeader = ['SUBJECT', 'TYPE', 'DIFFICULTY']
  const maxRef = Math.max(subjects.length, QUESTION_TYPES.length, DIFFICULTY_LEVELS.length)
  const refRows: string[][] = [refHeader]
  for (let i = 0; i < maxRef; i++) {
    refRows.push([
      subjects[i]?.name ?? '',
      QUESTION_TYPES[i] ?? '',
      DIFFICULTY_LEVELS[i] ?? '',
    ])
  }
  refRows.push([])
  refRows.push(['HƯỚNG DẪN ĐIỀN CỘT', 'QUY TẮC'])
  refRows.push([
    'SCORE',
    'Có thể để trống để tự lấy theo ô Điểm / câu khi tạo đề. Chỉ điền số dương nếu muốn đặt trọng số riêng (VD: Dễ = 1, Khó = 2).',
  ])
  refRows.push([
    'CORRECT',
    'Điền A/B/C/D cho câu 1 đáp án (SINGLE, TRUE_FALSE); ngăn cách dấu phẩy như A,C cho câu nhiều đáp án (MULTI).',
  ])
  refRows.push([
    'TOPIC',
    'Tùy chọn (có thể để trống). Nếu nhập, tên chủ đề phải khớp với chủ đề của môn học tương ứng.',
  ])

  const wb = XLSX.utils.book_new()
  const wsMain = XLSX.utils.aoa_to_sheet([header, ...sampleRows])
  wsMain['!cols'] = [
    { wch: 8 },
    { wch: 22 },
    { wch: 18 },
    { wch: 48 },
    { wch: 14 },
    { wch: 14 },
    { wch: 10 },
    { wch: 24 },
    { wch: 24 },
    { wch: 24 },
    { wch: 24 },
    { wch: 12 },
    { wch: 36 },
  ]
  const wsRef = XLSX.utils.aoa_to_sheet(refRows)
  XLSX.utils.book_append_sheet(wb, wsMain, 'ExamQuestions')
  XLSX.utils.book_append_sheet(wb, wsRef, 'Reference')
  XLSX.writeFile(wb, 'mau-import-de-thi.xlsx')
}

export function downloadQuestionBankTemplate(subjects: Subject[]): void {
  const defaultSubject = subjects[0]?.name || 'An toàn thông tin'
  const header = [
    'QUESTION_KEY',
    'SUBJECT_NAME',
    'TOPIC_NAME',
    'CONTENT',
    'TYPE',
    'DIFFICULTY',
    'ANSWER_CONTENT',
    'ANSWER_CORRECT',
    'ANSWER_EXPLANATION',
  ]
  const sampleRows = [
    ['Q001', defaultSubject, '', 'Chuẩn nào được dùng để sinh mã OTP 6 chữ số ngoại tuyến?', 'SINGLE', 'MEDIUM', 'TOTP (RFC 6238)', 'TRUE', 'Sinh mã theo chu kỳ 30 giây.'],
    ['Q001', defaultSubject, '', 'Chuẩn nào được dùng để sinh mã OTP 6 chữ số ngoại tuyến?', 'SINGLE', 'MEDIUM', 'CORS', 'FALSE', ''],
    ['Q002', defaultSubject, '', 'FLAG_SECURE ngăn chụp ảnh màn hình trên Android.', 'TRUE_FALSE', 'EASY', 'Đúng', 'TRUE', ''],
    ['Q002', defaultSubject, '', 'FLAG_SECURE ngăn chụp ảnh màn hình trên Android.', 'TRUE_FALSE', 'EASY', 'Sai', 'FALSE', ''],
  ]
  const wb = XLSX.utils.book_new()
  const ws = XLSX.utils.aoa_to_sheet([header, ...sampleRows])
  ws['!cols'] = [{ wch: 14 }, { wch: 24 }, { wch: 20 }, { wch: 44 }, { wch: 14 }, { wch: 14 }, { wch: 30 }, { wch: 16 }, { wch: 34 }]
  XLSX.utils.book_append_sheet(wb, ws, 'Questions')
  XLSX.writeFile(wb, 'mau-ngan-hang-cau-hoi.xlsx')
}

function parseExcelBoolean(raw: string): boolean {
  const normalized = raw.trim().toLowerCase()
  return normalized === 'true' || normalized === '1' || normalized === 'yes' || normalized === 'y' || normalized === 'x'
}

function buildQuestionDuplicateKey(
  subjectId: number | null,
  topicId: number | null,
  content: string,
  type: string,
  difficulty: string,
): string {
  return [
    String(subjectId ?? 'null'),
    String(topicId ?? 'null'),
    content.trim().toLowerCase(),
    type.trim().toUpperCase(),
    difficulty.trim().toUpperCase(),
  ].join('|')
}

function mergeGroupText(
  current: string,
  candidate: string,
  fieldLabel: string,
  rowNumber: number,
  errors: string[],
): string {
  const next = candidate.trim()
  if (!next) return current
  if (!current) return next
  if (current !== next) {
    errors.push(`Dòng ${rowNumber}: giá trị cột ${fieldLabel} không đồng nhất trong cùng nhóm QUESTION_KEY.`)
  }
  return current
}

export async function parseQuestionBankExcelFile(
  file: File,
  subjects: Subject[],
  topicsBySubject: Record<number, Topic[]>,
  existingQuestions: Question[] = [],
): Promise<ParsedQuestionBankResult> {
  const buffer = await file.arrayBuffer()
  const workbook = XLSX.read(buffer, { type: 'array' })
  const firstSheetName = workbook.SheetNames[0]
  if (!firstSheetName) {
    throw new Error('Tệp Excel không có trang tính (sheet) nào.')
  }

  const sheet = workbook.Sheets[firstSheetName]
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' })
  if (matrix.length < 2) {
    throw new Error('Tệp Excel trống hoặc chưa có dòng dữ liệu nào.')
  }

  const headers = (matrix[0] ?? []).map(normalizeHeader)
  const colIndex = (name: string) => headers.indexOf(name)

  const missingCols: string[] = []
  if (colIndex('QUESTION_KEY') === -1) missingCols.push('QUESTION_KEY')
  if (colIndex('SUBJECT_NAME') === -1 && colIndex('SUBJECT_ID') === -1) {
    missingCols.push('SUBJECT_NAME (hoặc SUBJECT_ID)')
  }
  if (colIndex('CONTENT') === -1) missingCols.push('CONTENT')
  if (colIndex('TYPE') === -1) missingCols.push('TYPE')
  if (colIndex('DIFFICULTY') === -1) missingCols.push('DIFFICULTY')
  if (missingCols.length > 0) {
    throw new Error(`Thiếu cột bắt buộc trong tệp mẫu: ${missingCols.join(', ')}`)
  }

  const subjectById = new Map(subjects.map((s) => [s.id, s]))
  const subjectByName = new Map(subjects.map((s) => [s.name.trim().toLowerCase(), s]))
  const existingKeys = new Set(
    existingQuestions.map((q) =>
      buildQuestionDuplicateKey(q.subjectId, q.topicId ?? null, q.content, q.type, q.difficulty),
    ),
  )

  interface MutableDraftGroup {
    questionKey: string
    firstRowNumber: number
    rowCount: number
    rawSubjectId: string
    rawSubjectName: string
    rawTopicId: string
    rawTopicName: string
    content: string
    type: string
    difficulty: string
    answers: Array<{
      rowNumber: number
      content: string
      correct: boolean
      explanation: string
    }>
    mergeErrors: string[]
  }

  const draftMap = new Map<string, MutableDraftGroup>()
  const unkeyedErrors: ParsedQuestionBankGroup[] = []
  let totalExcelRows = 0

  for (let i = 1; i < matrix.length; i++) {
    const row = matrix[i] ?? []
    if (row.every((cell) => normalizeString(cell) === '')) continue
    totalExcelRows++

    const readCol = (name: string) => {
      const idx = colIndex(name)
      return idx >= 0 ? normalizeString(row[idx]) : ''
    }

    const rowNumber = i + 1
    const key = readCol('QUESTION_KEY')
    if (!key) {
      unkeyedErrors.push({
        questionKey: `(Dòng ${rowNumber})`,
        firstRowNumber: rowNumber,
        rowCount: 1,
        subjectId: null,
        subjectName: readCol('SUBJECT_NAME'),
        topicId: null,
        topicName: readCol('TOPIC_NAME'),
        content: readCol('CONTENT') || '(Thiếu mã QUESTION_KEY)',
        type: readCol('TYPE'),
        difficulty: readCol('DIFFICULTY'),
        answers: [],
        errors: [`Dòng ${rowNumber}: thiếu mã nhóm QUESTION_KEY.`],
        isDuplicate: false,
        isValid: false,
      })
      continue
    }

    let draft = draftMap.get(key)
    if (!draft) {
      draft = {
        questionKey: key,
        firstRowNumber: rowNumber,
        rowCount: 0,
        rawSubjectId: '',
        rawSubjectName: '',
        rawTopicId: '',
        rawTopicName: '',
        content: '',
        type: '',
        difficulty: '',
        answers: [],
        mergeErrors: [],
      }
      draftMap.set(key, draft)
    }

    draft.rowCount++
    draft.rawSubjectId = mergeGroupText(draft.rawSubjectId, readCol('SUBJECT_ID'), 'SUBJECT_ID', rowNumber, draft.mergeErrors)
    draft.rawSubjectName = mergeGroupText(draft.rawSubjectName, readCol('SUBJECT_NAME'), 'SUBJECT_NAME', rowNumber, draft.mergeErrors)
    draft.rawTopicId = mergeGroupText(draft.rawTopicId, readCol('TOPIC_ID'), 'TOPIC_ID', rowNumber, draft.mergeErrors)
    draft.rawTopicName = mergeGroupText(draft.rawTopicName, readCol('TOPIC_NAME'), 'TOPIC_NAME', rowNumber, draft.mergeErrors)
    draft.content = mergeGroupText(draft.content, readCol('CONTENT'), 'CONTENT', rowNumber, draft.mergeErrors)
    draft.type = mergeGroupText(draft.type, readCol('TYPE').toUpperCase().replace(/[-\s]+/g, '_'), 'TYPE', rowNumber, draft.mergeErrors)
    draft.difficulty = mergeGroupText(
      draft.difficulty,
      readCol('DIFFICULTY').toUpperCase().replace(/[-\s]+/g, '_'),
      'DIFFICULTY',
      rowNumber,
      draft.mergeErrors,
    )

    const answerContent = readCol('ANSWER_CONTENT')
    const answerCorrectRaw = readCol('ANSWER_CORRECT')
    const answerExplanation = readCol('ANSWER_EXPLANATION')
    if (answerContent || answerCorrectRaw || answerExplanation) {
      draft.answers.push({
        rowNumber,
        content: answerContent,
        correct: parseExcelBoolean(answerCorrectRaw),
        explanation: answerExplanation,
      })
    }
  }

  if (totalExcelRows === 0) {
    throw new Error('Không tìm thấy dòng dữ liệu hợp lệ nào trong tệp Excel.')
  }

  const seenInFile = new Set<string>()
  const groups: ParsedQuestionBankGroup[] = [...unkeyedErrors]

  for (const draft of draftMap.values()) {
    const errors: string[] = [...draft.mergeErrors]
    let isDuplicate = false

    let matchedSubject: Subject | undefined
    if (draft.rawSubjectId) {
      const parsedSubjectId = Number(draft.rawSubjectId)
      if (!Number.isInteger(parsedSubjectId)) {
        errors.push(`SUBJECT_ID "${draft.rawSubjectId}" phải là số nguyên.`)
      } else {
        matchedSubject = subjectById.get(parsedSubjectId)
        if (!matchedSubject) errors.push(`Không tìm thấy môn học có ID = ${parsedSubjectId}.`)
      }
    } else if (draft.rawSubjectName) {
      matchedSubject = subjectByName.get(draft.rawSubjectName.toLowerCase())
      if (!matchedSubject) errors.push(`Không tìm thấy môn học "${draft.rawSubjectName}".`)
    } else {
      errors.push('Thiếu thông tin môn học (SUBJECT_NAME hoặc SUBJECT_ID).')
    }

    let matchedTopic: Topic | undefined
    if (matchedSubject) {
      const subjectTopics = topicsBySubject[matchedSubject.id] ?? []
      if (draft.rawTopicId) {
        const parsedTopicId = Number(draft.rawTopicId)
        if (!Number.isInteger(parsedTopicId)) {
          errors.push(`TOPIC_ID "${draft.rawTopicId}" phải là số nguyên.`)
        } else {
          matchedTopic = subjectTopics.find((t) => t.id === parsedTopicId)
          if (!matchedTopic) errors.push(`Không tìm thấy chủ đề ID = ${parsedTopicId} thuộc môn "${matchedSubject.name}".`)
        }
      } else if (draft.rawTopicName) {
        matchedTopic = subjectTopics.find((t) => t.name.trim().toLowerCase() === draft.rawTopicName.toLowerCase())
        if (!matchedTopic) errors.push(`Không tìm thấy chủ đề "${draft.rawTopicName}" thuộc môn "${matchedSubject.name}".`)
      }
    }

    if (!draft.content) {
      errors.push('Thiếu nội dung câu hỏi (CONTENT).')
    }
    if (!(QUESTION_TYPES as readonly string[]).includes(draft.type)) {
      errors.push(`Loại câu hỏi "${draft.type || '(trống)'}" không hợp lệ (chấp nhận SINGLE, MULTI, TRUE_FALSE, FILL_BLANK).`)
    }
    if (!(DIFFICULTY_LEVELS as readonly string[]).includes(draft.difficulty)) {
      errors.push(`Độ khó "${draft.difficulty || '(trống)'}" không hợp lệ (chấp nhận EASY, MEDIUM, HARD).`)
    }

    const nonBlankAnswers = draft.answers.filter((a) => a.content.trim().length > 0)
    if (nonBlankAnswers.length === 0) {
      errors.push('Cần ít nhất 1 phương án trả lời (ANSWER_CONTENT).')
    } else {
      const correctCount = nonBlankAnswers.filter((a) => a.correct).length
      if ((draft.type === 'SINGLE' || draft.type === 'TRUE_FALSE') && correctCount !== 1) {
        errors.push(`Câu loại ${draft.type} phải có đúng 1 đáp án đánh dấu TRUE.`)
      } else if ((draft.type === 'MULTI' || draft.type === 'FILL_BLANK') && correctCount < 1) {
        errors.push(`Câu loại ${draft.type} phải có ít nhất 1 đáp án đánh dấu TRUE.`)
      }
    }

    if (
      matchedSubject &&
      draft.content &&
      (QUESTION_TYPES as readonly string[]).includes(draft.type) &&
      (DIFFICULTY_LEVELS as readonly string[]).includes(draft.difficulty)
    ) {
      const duplicateKey = buildQuestionDuplicateKey(
        matchedSubject.id,
        matchedTopic?.id ?? null,
        draft.content,
        draft.type,
        draft.difficulty,
      )
      if (seenInFile.has(duplicateKey)) {
        isDuplicate = true
        errors.push('Câu hỏi bị trùng với câu khác trong cùng tệp Excel (sẽ bị bỏ qua khi import).')
      } else {
        seenInFile.add(duplicateKey)
        if (existingKeys.has(duplicateKey)) {
          isDuplicate = true
          errors.push('Câu hỏi đã tồn tại trong Ngân hàng câu hỏi (sẽ bị bỏ qua khi import).')
        }
      }
    }

    groups.push({
      questionKey: draft.questionKey,
      firstRowNumber: draft.firstRowNumber,
      rowCount: draft.rowCount,
      subjectId: matchedSubject?.id ?? null,
      subjectName: matchedSubject?.name ?? draft.rawSubjectName,
      topicId: matchedTopic?.id ?? null,
      topicName: matchedTopic?.name ?? draft.rawTopicName,
      content: draft.content,
      type: draft.type,
      difficulty: draft.difficulty,
      answers: nonBlankAnswers,
      errors,
      isDuplicate,
      isValid: errors.length === 0,
    })
  }

  const validCount = groups.filter((g) => g.isValid).length
  const duplicateCount = groups.filter((g) => g.isDuplicate).length
  return {
    fileName: file.name,
    totalExcelRows,
    groups,
    validCount,
    errorCount: groups.length - validCount,
    duplicateCount,
  }
}

const IMPORT_FIELD_LABELS: Record<string, string> = {
  file: 'Tệp tin',
  sheet: 'Trang tính',
  header: 'Dòng tiêu đề',
  question_key: 'Mã câu hỏi (QUESTION_KEY)',
  subject: 'Môn học',
  subject_id: 'ID môn học',
  subject_name: 'Tên môn học',
  topic_id: 'ID chủ đề',
  topic_name: 'Tên chủ đề',
  content: 'Nội dung câu hỏi',
  type: 'Loại câu hỏi',
  difficulty: 'Độ khó',
  answer_content: 'Nội dung đáp án',
  answer_correct: 'Đáp án đúng',
}

const IMPORT_MESSAGE_MAP: Record<string, string> = {
  'File is empty': 'Tệp Excel trống.',
  'Excel sheet is empty': 'Trang tính Excel không có dữ liệu.',
  'Cannot read Excel file': 'Không thể đọc tệp Excel.',
  'Header row is missing': 'Thiếu dòng tiêu đề (dòng 1).',
  'Missing required column': 'Thiếu cột bắt buộc trong tệp.',
  'Provide subject_id or subject_name': 'Cần có cột SUBJECT_NAME hoặc SUBJECT_ID.',
  'question_key is required': 'Thiếu mã nhóm QUESTION_KEY.',
  'Subject not found': 'Không tìm thấy môn học trong hệ thống.',
  'subject_id or subject_name is required': 'Thiếu thông tin môn học (SUBJECT_NAME hoặc SUBJECT_ID).',
  'Topic not found or does not belong to subject': 'Không tìm thấy chủ đề hoặc chủ đề không thuộc môn học này.',
  'Use SINGLE, MULTI, TRUE_FALSE or FILL_BLANK': 'Loại câu hỏi phải là SINGLE, MULTI, TRUE_FALSE hoặc FILL_BLANK.',
  'Use EASY, MEDIUM or HARD': 'Độ khó phải là EASY, MEDIUM hoặc HARD.',
  'content is required': 'Thiếu nội dung câu hỏi.',
  'Duplicate question in import file. This row was skipped': 'Câu hỏi bị trùng lặp trong cùng tệp Excel (đã bỏ qua).',
  'Question already exists. This row was skipped': 'Câu hỏi đã tồn tại trong Ngân hàng câu hỏi (đã bỏ qua).',
  'At least one answer is required': 'Cần ít nhất 1 phương án trả lời.',
  'This type must have exactly one correct answer': 'Câu loại SINGLE / TRUE_FALSE phải có đúng 1 đáp án đúng.',
  'This type must have at least one correct answer': 'Câu loại MULTI phải có ít nhất 1 đáp án đúng.',
  'At least one answer must be marked correct': 'Phải đánh dấu ít nhất 1 đáp án đúng.',
  'Invalid number': 'Giá trị số không hợp lệ.',
  'Conflicting values in the same question group': 'Giá trị giữa các dòng cùng QUESTION_KEY không đồng nhất.',
}

export function translateQuestionImportError(err: QuestionImportError): {
  keyLabel: string | null
  rowLabel: string
  fieldLabel: string
  message: string
} {
  const fieldLabel = IMPORT_FIELD_LABELS[err.field] ?? err.field
  const translated = IMPORT_MESSAGE_MAP[err.message] ?? err.message
  return {
    keyLabel: err.questionKey?.trim() || null,
    rowLabel: err.rowNumber > 0 ? `Dòng ${err.rowNumber}` : 'Chung',
    fieldLabel,
    message: translated,
  }
}
