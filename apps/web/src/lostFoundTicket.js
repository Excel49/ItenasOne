export function ticketValidationPayload(value) {
  return { ticket_code: String(value ?? '').trim() }
}

export function ticketHandoverPayload(validatedTicketCode) {
  return { ticket_code: String(validatedTicketCode ?? '').trim(), identity_verified: true }
}
