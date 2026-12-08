export function exitDone(): string {
  return 'Done'
}

export function exitFailed(): string {
  return 'Failed'
}

export function exitUnchanged(): string {
  return 'Nothing changed, you cancelled or what it would write is already there'
}

export function exitInput(): string {
  return 'Invalid input, the message names the field and what it takes'
}

export function exitNetwork(): string {
  return 'A network request failed, try again'
}
