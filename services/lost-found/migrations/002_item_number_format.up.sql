ALTER TABLE lost_found_schema.items
    ADD CONSTRAINT items_item_no_format
    CHECK (item_no ~ '^BRG-[0-9]{6}-[0-9]{4}$');

