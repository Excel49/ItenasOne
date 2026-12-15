import test from 'node:test'
import assert from 'node:assert/strict'
import { ticketHandoverPayload, ticketValidationPayload } from './lostFoundTicket.js'

test('validation uses the scanned ticket code after trimming surrounding whitespace', () => {
  assert.deepEqual(ticketValidationPayload('  ticket-valid-123  '), { ticket_code: 'ticket-valid-123' })
})

test('handover forwards the same validated ticket code and identity confirmation', () => {
  const validated = ticketValidationPayload('  ticket-valid-123  ')
  assert.deepEqual(ticketHandoverPayload(validated.ticket_code), {
    ticket_code: 'ticket-valid-123',
    identity_verified: true,
  })
})

test('handover does not send an absent ticket code as a valid payload', () => {
  assert.deepEqual(ticketHandoverPayload(undefined), { ticket_code: '', identity_verified: true })
})
