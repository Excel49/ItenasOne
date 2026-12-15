# ITENAS ONE Campus Directory Data

## Sources and verification policy

The initial catalog is based on these institution sources:

- Itenas campus facilities: https://www.itenas.ac.id/fasilitas
- Itenas Library facilities: https://lib.itenas.ac.id/fasilitas/
- Rekinas facilities (laboratory/studio/workshop list): https://rekinas.itenas.ac.id/facilities
- Sustainability Report 2023 requested source: https://www.itenas.ac.id/wp-content/uploads/2024/10/Sustainability-Report-2023.pdf
- Faculty/program navigation and prodi details: https://www.itenas.ac.id/fasilitas, https://www.itenas.ac.id/prodi/informatika, and https://www.itenas.ac.id/prodi/sistem-informasi

The public pages provided names and some descriptions/hours/locations, but did not publish usable campus coordinates. Official facility image URLs are stored only for entries where an image was explicitly linked by the official facilities page. Other records show a neutral placeholder. No room numbers, coordinates, operating hours, or contacts were inferred.

The Sustainability Report PDF URL could not be retrieved during this implementation run. No directory fact is attributed to that PDF; it should be reviewed before using it as a source.

## Seeded data

`infra/postgres/seeds/directory-campus.sql` is an insert-only, repeatable seed. Run it after migration 002 with:

```powershell
python infra/postgres/seed_directory.py
```

It adds the three faculties and 17 current programs listed in the institution's faculty navigation: FTI (8 including S1/S2), FTSP (5 including S1/S2), and FAD (4). It imports the names grouped under faculties from the Rekinas laboratory page; their room/building addresses are intentionally left unset. It adds support facilities and the library services/location floors published by the two official facility pages. Known hours and contact details are retained only where those pages state them.

Building relationships:

| Building | Related program | Verification |
| --- | --- | --- |
| Gedung 2 | Informatika (S1) only | `NEEDS_REVIEW`; mapping is an explicit project requirement, while an official building map was not available in the fetched source pages |
| Gedung 4 | Sistem Informasi (S1) only | `NEEDS_REVIEW`; mapping is an explicit project requirement, while an official building map was not available in the fetched source pages |
| Suciati Bunarto (Gedung 9) | Perpustakaan | `VERIFIED`; the official Itenas facility page names the library building |

Program names and faculty association are marked `VERIFIED` from the live Itenas faculty navigation. The two program/building links above remain pending confirmation. The prodi page publishes `kaprodi@itenas.ac.id` for Informatika and `kaprodi_is@itenas.ac.id` for Sistem Informasi; those are stored as program contacts. Facility entries whose building number is not stated are marked `NEEDS_REVIEW` even when their text is sourced, so administrators can verify the precise building placement.

## Data safety and administration

Migration `services/directory-notification/migrations/002_campus_directory.up.sql` is additive. It adds building, faculty, study-program and laboratory entities and relationships; adds source, photo, contact, coordinate, active and verification metadata; and marks old `DEMO*` facilities and units inactive without deleting rows. Public MHS/DSN/PTG reads return active entries. Only ADM has catalog create/update/delete permissions and may request inactive entries. Foreign keys restrict deletion of referenced master records.

Seed conflicts never overwrite administrator edits. Running the seed repeatedly inserts only missing records; it never deletes or resets existing directory data. Coordinates are optional and no map marker is displayed until ADM records verified coordinates.

## Pending data verification

- Confirm Gedung 2 and Gedung 4 placements against an official campus map.
- Confirm current hours for services whose official page gives no schedule or is dated.
- Confirm precise building/floor for facilities listed only as being on campus/in an area.
- Sustainability Report 2023 could not be retrieved for cross-checking.
- ADM should add current official images/contacts and set `verification_status=VERIFIED` only after checking each field; otherwise keep `NEEDS_REVIEW`.
