function normalizeQuestion(question = '') {
  return question.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

function pluralize(count, singular, plural = `${singular}s`) {
  return count === 1 ? singular : plural;
}

function getDeskLabelList(desks) {
  const labels = desks.map((desk) => desk.label || desk.id).filter(Boolean);

  if (labels.length === 0) {
    return '';
  }

  return ` (${labels.join(', ')})`;
}

function getPresentRows(rows = []) {
  return rows.filter((row) => row.check_in && row.status !== 'rejected');
}

function answerDeskOccupancy(desks = []) {
  const occupiedDesks = desks.filter((desk) => desk.status === 'occupied');
  const totalDesks = desks.length;

  if (totalDesks === 0) {
    return 'I could not find any desk data yet.';
  }

  return `${occupiedDesks.length} of ${totalDesks} desks are occupied${getDeskLabelList(occupiedDesks)}.`;
}

function answerFreeDesks(desks = []) {
  const freeDesks = desks.filter((desk) => desk.status === 'free');
  const totalDesks = desks.length;

  if (totalDesks === 0) {
    return 'I could not find any desk data yet.';
  }

  return `${freeDesks.length} of ${totalDesks} desks are free${getDeskLabelList(freeDesks)}.`;
}

function answerAdminPresentEmployees(rows = []) {
  const presentRows = getPresentRows(rows);
  const pendingCount = rows.filter((row) => row.status === 'pending').length;
  const names = presentRows.map((row) => row.name).filter(Boolean).slice(0, 5);
  const pendingText = pendingCount > 0 ? ` ${pendingCount} pending ${pluralize(pendingCount, 'approval')}.` : '';
  const namesText = names.length > 0 ? ` Present: ${names.join(', ')}.` : '';

  return `${presentRows.length} ${pluralize(presentRows.length, 'employee')} are present today.${pendingText}${namesText}`;
}

function answerEmployeePresentStatus(status) {
  if (!status || status.status === 'not_checked_in') {
    return 'You have not checked in today.';
  }

  if (status.status === 'rejected') {
    return 'Your attendance was rejected today, so you are not counted as present.';
  }

  return `You are checked in today with ${status.status} status${status.desk_id ? ` and desk ${status.desk_id}` : ''}.`;
}

function answerEmployeeAttendanceDays(history = []) {
  const attendedRows = history.filter((row) => row.status !== 'rejected');
  const approvedCount = history.filter((row) => row.status === 'approved').length;
  const deskCount = new Set(history.map((row) => row.desk || row.desk_id).filter(Boolean)).size;

  return `You have ${attendedRows.length} attended ${pluralize(attendedRows.length, 'day')}, including ${approvedCount} approved ${pluralize(approvedCount, 'day')}. You used ${deskCount} ${pluralize(deskCount, 'desk')} in this history window.`;
}

function answerPendingApprovals(rows = []) {
  const pendingRows = rows.filter((row) => row.status === 'pending');
  const names = pendingRows.map((row) => row.name).filter(Boolean).slice(0, 5);
  const namesText = names.length > 0 ? ` Pending: ${names.join(', ')}.` : '';

  return `${pendingRows.length} attendance ${pluralize(pendingRows.length, 'request')} need approval.${namesText}`;
}

function answerMyDesk(status) {
  if (status?.desk_id) {
    return `Your current desk is ${status.desk_id}.`;
  }

  if (status?.status === 'approved') {
    return 'Your attendance is approved, but you have not selected a desk yet.';
  }

  return 'You do not have an active desk assigned right now.';
}

export function getAssistantSuggestions(role) {
  if (role === 'admin') {
    return [
      'How many seats are occupied?',
      'How many employees are present?',
      'How many approvals are pending?',
      'How many desks are free?',
    ];
  }

  return [
    'How many days did I attend?',
    'What is my status today?',
    'What desk am I using?',
    'How many seats are occupied?',
  ];
}

export function answerOfficeQuestion(question, context = {}) {
  const normalizedQuestion = normalizeQuestion(question);
  const {
    adminAttendance = [],
    desks = [],
    myHistory = [],
    myStatus = null,
    role = 'employee',
  } = context;

  if (!normalizedQuestion) {
    return 'Ask me about attendance, desks, pending approvals, or your current status.';
  }

  const asksAboutDesks = /\b(desk|desks|seat|seats)\b/.test(normalizedQuestion);
  const asksOccupied = /\b(occupied|busy|used|taken)\b/.test(normalizedQuestion);
  const asksFree = /\b(free|available|open|empty)\b/.test(normalizedQuestion);
  const asksPresent = /\b(present|checked in|checkedin|arrived)\b/.test(normalizedQuestion);
  const asksAttendanceDays = /\b(days|history|attended|attendance)\b/.test(normalizedQuestion);
  const asksPending = /\b(pending|approval|approve|approvals)\b/.test(normalizedQuestion);
  const asksMyDesk = /\b(my desk|desk am i|desk i am|using)\b/.test(normalizedQuestion);
  const asksStatus = /\b(status|today)\b/.test(normalizedQuestion);

  if (asksAboutDesks && asksOccupied) {
    return answerDeskOccupancy(desks);
  }

  if (asksAboutDesks && asksFree) {
    return answerFreeDesks(desks);
  }

  if (role === 'admin' && asksPending) {
    return answerPendingApprovals(adminAttendance);
  }

  if (role === 'admin' && asksPresent) {
    return answerAdminPresentEmployees(adminAttendance);
  }

  if (role !== 'admin' && asksMyDesk) {
    return answerMyDesk(myStatus);
  }

  if (role !== 'admin' && asksAttendanceDays) {
    return answerEmployeeAttendanceDays(myHistory);
  }

  if (role !== 'admin' && (asksPresent || asksStatus)) {
    return answerEmployeePresentStatus(myStatus);
  }

  return `I can answer: ${getAssistantSuggestions(role).join(' ')}`;
}
