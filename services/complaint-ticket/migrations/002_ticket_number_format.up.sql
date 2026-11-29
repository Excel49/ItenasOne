ALTER TABLE complaint_schema.tickets
    ADD CONSTRAINT tickets_ticket_no_format
    CHECK (ticket_no ~ '^ITN-[0-9]{6}-[0-9]{4}$');

