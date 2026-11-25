pg_dump: warning: there are circular foreign-key constraints on this table:
pg_dump: detail: users
pg_dump: hint: You might not be able to restore the dump without using --disable-triggers or temporarily dropping the constraints.
pg_dump: hint: Consider using a full dump instead of a --data-only dump to avoid this problem.
--
-- PostgreSQL database dump
--

\restrict S00xyZfIF6PtPfQ0cPyV8MfI8QvfQPsZ7nZuPZ5ZOpEqJD01CqjrSqDBdiZ5VlR

-- Dumped from database version 15.19 (Debian 15.19-1.pgdg13+2)
-- Dumped by pg_dump version 15.19 (Debian 15.19-1.pgdg13+2)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Data for Name: _prisma_migrations; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public._prisma_migrations (id, checksum, finished_at, migration_name, logs, rolled_back_at, started_at, applied_steps_count) FROM stdin;
de875216-9438-47a9-8778-3fd335e1a51a	9440e027001595c180f137cc6d61be719f4c432fed1c4383492c8b0c5016467b	2026-11-24 11:20:30.95306+00	20261105054456_init	\N	\N	2026-11-24 11:20:28.526619+00	1
ef22c9c7-529c-41c9-a77b-42d879bea9bf	55f2e1c96aa0076271d149b6e2d45d159616a21c7a5cf77cf2ce6cd4cfb41678	2026-11-24 11:20:32.655165+00	20261124090000_fase2_expenses_and_per_sack	\N	\N	2026-11-24 11:20:30.966464+00	1
6cb2fea7-24ac-4bd9-8154-fc027da07569	c7b94589a157914f408d18fb139a45a8d9cf42040cc2246383ad61f87d559e6f	2026-11-24 11:51:54.286056+00	20261124115153_add_areas_schedule_adjustments	\N	\N	2026-11-24 11:51:53.199752+00	1
\.


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.users (id, full_name, email, password_hash, status, approved_by, approved_at, created_at, updated_at) FROM stdin;
10e81db0-2671-4ea0-9611-2164a636643b	Admin Utama	admin@bersihku.com	$2b$10$HsTpV2M9L14cCWG4DdlcC.M/LLor02vwR/1dGzol/y4PqnRkS3D1K	approved	\N	2026-11-24 13:12:26.214	2026-11-24 11:20:37.336	2026-11-24 13:12:26.216
6ffb7f54-3810-4b71-9c89-2bd2cc5f8199	Agiel	agiel@example.com	$2b$10$Xy9nqOZsuf84TFJD1Rdrn.8PNgqq.sC4ennsqAGfEngLmjzkPgaVm	approved	10e81db0-2671-4ea0-9611-2164a636643b	2026-11-24 13:12:26.326	2026-11-24 11:20:37.411	2026-11-24 13:12:26.328
de052f0d-c0c0-429b-92ec-fc3811dd974d	budi 	budi@example.com	$2b$10$erWovmgpj7ABek.iy9MNfu69P6FF7MG6I4G3RhKGo9VB9hBzKwTrm	approved	10e81db0-2671-4ea0-9611-2164a636643b	2026-11-25 02:13:38.657	2026-11-25 02:12:32.967	2026-11-25 02:13:38.658
\.


--
-- Data for Name: areas; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.areas (id, name, collector_id, route_notes, is_active, created_at, updated_at) FROM stdin;
c87717d7-d82c-4654-a694-089de4599a53	RT 01	6ffb7f54-3810-4b71-9c89-2bd2cc5f8199	\N	t	2026-11-24 11:59:04.835	2026-11-24 13:12:26.368
932c02d4-6b84-4f46-9708-6e259fb3bec7	RT 02	de052f0d-c0c0-429b-92ec-fc3811dd974d	\N	t	2026-11-25 02:03:00.158	2026-11-25 02:13:45.625
\.


--
-- Data for Name: area_assignment_history; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.area_assignment_history (id, area_id, collector_id, started_at, ended_at, changed_by, created_at) FROM stdin;
00000000-0000-4000-8000-000000000001	c87717d7-d82c-4654-a694-089de4599a53	6ffb7f54-3810-4b71-9c89-2bd2cc5f8199	2026-11-24 11:59:04.847	\N	10e81db0-2671-4ea0-9611-2164a636643b	2026-11-24 11:59:04.848
f32af83e-232e-4ef5-baa5-d1fb5c5f058f	932c02d4-6b84-4f46-9708-6e259fb3bec7	de052f0d-c0c0-429b-92ec-fc3811dd974d	2026-11-25 02:13:45.626	\N	10e81db0-2671-4ea0-9611-2164a636643b	2026-11-25 02:13:45.625
\.


--
-- Data for Name: cash_handovers; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.cash_handovers (id, collector_id, amount, handed_over_at, received_by, note, created_at, voided_at, voided_by, void_reason) FROM stdin;
\.


--
-- Data for Name: collection_sessions; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.collection_sessions (id, collector_id, session_date, status, started_at, finished_at, updated_at) FROM stdin;
5e003e6f-0053-4a46-8650-cbeaebd318d6	6ffb7f54-3810-4b71-9c89-2bd2cc5f8199	2026-11-25	in_progress	2026-11-25 01:15:47.369	\N	2026-11-25 01:15:47.368
\.


--
-- Data for Name: expense_categories; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.expense_categories (id, name, kind, is_active, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: expenses; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.expenses (id, category_id, expense_date, amount, description, vendor_name, recorded_by, created_at, voided_at, voided_by, void_reason) FROM stdin;
\.


--
-- Data for Name: expense_items; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.expense_items (id, expense_id, item_name, quantity, unit, unit_price, line_total) FROM stdin;
\.


--
-- Data for Name: expense_receipts; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.expense_receipts (id, expense_id, file_key, mime_type, size_bytes, uploaded_at) FROM stdin;
\.


--
-- Data for Name: import_batches; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.import_batches (id, uploaded_by, import_type, file_name, file_type, status, total_rows, success_rows, failed_rows, created_at) FROM stdin;
\.


--
-- Data for Name: houses; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.houses (id, owner_name, rt, gang, address_note, collector_id, default_fee, next_due_date, interval_days, import_batch_id, is_active, created_at, updated_at, deleted_at, area_id, route_order) FROM stdin;
a1400000-0000-4000-8000-000000000001	Ibu Siti	02	Gang Mawar	\N	6ffb7f54-3810-4b71-9c89-2bd2cc5f8199	5000	2026-12-01	7	\N	t	2026-11-24 11:20:37.476	2026-11-25 01:15:47.368	\N	c87717d7-d82c-4654-a694-089de4599a53	1
a1400000-0000-4000-8000-000000000002	Pak Lurah	04	Gang Anggrek	\N	6ffb7f54-3810-4b71-9c89-2bd2cc5f8199	5000	2026-12-01	7	\N	t	2026-11-24 11:20:37.498	2026-11-25 01:15:47.368	\N	c87717d7-d82c-4654-a694-089de4599a53	2
a1400000-0000-4000-8000-000000000003	Bapak Budi	01	Gang Kenanga	\N	6ffb7f54-3810-4b71-9c89-2bd2cc5f8199	5000	2026-12-02	7	\N	t	2026-11-24 11:20:37.519	2026-11-25 01:15:47.368	\N	c87717d7-d82c-4654-a694-089de4599a53	3
41085076-1bc4-4913-8622-fd998c1c7c18	Bu Sopian	01	8	\N	6ffb7f54-3810-4b71-9c89-2bd2cc5f8199	5000	2026-11-28	7	\N	t	2026-11-25 01:06:39.979	2026-11-25 01:15:47.368	\N	\N	\N
53124108-31ea-4ddf-a10b-e4e8b31ddcfb	Ibu Siti	02	Mawar	\N	6ffb7f54-3810-4b71-9c89-2bd2cc5f8199	5000	2026-12-02	7	\N	t	2026-11-25 01:06:40.093	2026-11-25 01:15:47.368	\N	\N	\N
e1b7e384-2932-484f-a218-1b10e608d34c	Bapak RT	01	Melati	\N	6ffb7f54-3810-4b71-9c89-2bd2cc5f8199	5000	2026-12-01	7	\N	t	2026-11-25 01:06:40.12	2026-11-25 01:15:47.368	\N	\N	\N
\.


--
-- Data for Name: house_fee_history; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.house_fee_history (id, house_id, old_fee, new_fee, changed_by, changed_at) FROM stdin;
\.


--
-- Data for Name: pickup_records; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.pickup_records (id, house_id, collector_id, due_date, pickup_status, picked_at, sacks_count, calculated_amount, payment_status, created_at, updated_at) FROM stdin;
36e0b04a-102e-47d6-b1dc-c61e7dc88a86	a1400000-0000-4000-8000-000000000002	6ffb7f54-3810-4b71-9c89-2bd2cc5f8199	2026-11-24	sudah_diambil	2026-11-24 13:12:26.473	3	5000	belum_bayar	2026-11-24 11:20:37.561	2026-11-24 13:12:26.474
ccf2842f-51fc-49a5-9a06-0501c7927642	a1400000-0000-4000-8000-000000000002	6ffb7f54-3810-4b71-9c89-2bd2cc5f8199	2026-11-07	sudah_diambil	2026-11-07 11:46:04.112	3	15000	belum_bayar	2026-11-25 01:06:40.164	2026-11-25 01:06:40.164
d8cfd42a-73af-4221-98ee-77d6fe672ed8	a1400000-0000-4000-8000-000000000001	6ffb7f54-3810-4b71-9c89-2bd2cc5f8199	2026-11-24	belum_diambil	\N	0	5000	belum_bayar	2026-11-24 11:20:37.54	2026-11-25 01:06:40.205
8d75e73d-e7e2-4edb-992b-018a787ba3a1	53124108-31ea-4ddf-a10b-e4e8b31ddcfb	6ffb7f54-3810-4b71-9c89-2bd2cc5f8199	2026-11-04	sudah_diambil	2026-11-07 09:04:40.214	10	50000	sebagian	2026-11-25 01:06:40.147	2026-11-25 01:06:40.278
d300bfee-c3d2-4fd2-a7ab-095d1012782a	a1400000-0000-4000-8000-000000000001	6ffb7f54-3810-4b71-9c89-2bd2cc5f8199	2026-11-07	sudah_diambil	2026-11-07 11:51:06.907	2	10000	sebagian	2026-11-25 01:06:40.186	2026-11-25 01:06:40.32
028ee88e-b02e-42c9-bbb1-206dcb13ba9c	a1400000-0000-4000-8000-000000000003	6ffb7f54-3810-4b71-9c89-2bd2cc5f8199	2026-11-25	belum_diambil	\N	\N	0	belum_bayar	2026-11-25 01:15:47.368	2026-11-25 01:15:47.368
f75f3c2d-1d7d-4b8f-96fd-7e2a8daae7d1	41085076-1bc4-4913-8622-fd998c1c7c18	6ffb7f54-3810-4b71-9c89-2bd2cc5f8199	2026-11-07	belum_diambil	\N	\N	0	belum_bayar	2026-11-25 01:15:47.368	2026-11-25 01:15:47.368
ea4a04c2-938c-4436-8a31-a73fcf6db7f9	41085076-1bc4-4913-8622-fd998c1c7c18	6ffb7f54-3810-4b71-9c89-2bd2cc5f8199	2026-11-14	belum_diambil	\N	\N	0	belum_bayar	2026-11-25 01:15:47.368	2026-11-25 01:15:47.368
08ea365c-e958-4ec5-9259-9b9df67274e6	41085076-1bc4-4913-8622-fd998c1c7c18	6ffb7f54-3810-4b71-9c89-2bd2cc5f8199	2026-11-21	belum_diambil	\N	\N	0	belum_bayar	2026-11-25 01:15:47.368	2026-11-25 01:15:47.368
0c417fe4-57cc-48f6-8522-23e62047a7f3	53124108-31ea-4ddf-a10b-e4e8b31ddcfb	6ffb7f54-3810-4b71-9c89-2bd2cc5f8199	2026-11-11	belum_diambil	\N	\N	0	belum_bayar	2026-11-25 01:15:47.368	2026-11-25 01:15:47.368
b0134005-6cf2-473b-897b-b5c899c85132	53124108-31ea-4ddf-a10b-e4e8b31ddcfb	6ffb7f54-3810-4b71-9c89-2bd2cc5f8199	2026-11-18	belum_diambil	\N	\N	0	belum_bayar	2026-11-25 01:15:47.368	2026-11-25 01:15:47.368
7c5c3d9b-f2e2-4255-8f0d-4a9fd963d613	53124108-31ea-4ddf-a10b-e4e8b31ddcfb	6ffb7f54-3810-4b71-9c89-2bd2cc5f8199	2026-11-25	belum_diambil	\N	\N	0	belum_bayar	2026-11-25 01:15:47.368	2026-11-25 01:15:47.368
e6ddb1e3-b67f-4270-95bc-a00e68ee9da3	e1b7e384-2932-484f-a218-1b10e608d34c	6ffb7f54-3810-4b71-9c89-2bd2cc5f8199	2026-11-10	belum_diambil	\N	\N	0	belum_bayar	2026-11-25 01:15:47.368	2026-11-25 01:15:47.368
cb847e9c-511f-4d3d-9bee-ce1abd450192	e1b7e384-2932-484f-a218-1b10e608d34c	6ffb7f54-3810-4b71-9c89-2bd2cc5f8199	2026-11-17	belum_diambil	\N	\N	0	belum_bayar	2026-11-25 01:15:47.368	2026-11-25 01:15:47.368
a1bcc195-e171-445c-94e3-0a2d237a1633	e1b7e384-2932-484f-a218-1b10e608d34c	6ffb7f54-3810-4b71-9c89-2bd2cc5f8199	2026-11-24	belum_diambil	\N	\N	0	belum_bayar	2026-11-25 01:15:47.368	2026-11-25 01:15:47.368
\.


--
-- Data for Name: payments; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.payments (id, record_id, received_by, amount, paid_at, note, voided_at, updated_at, method, verification_status, verified_by, verified_at) FROM stdin;
69c90bbf-4fa5-4e90-a0b8-6ece585bf863	8d75e73d-e7e2-4edb-992b-018a787ba3a1	6ffb7f54-3810-4b71-9c89-2bd2cc5f8199	5000	2026-11-07 09:06:09.068	\N	\N	2026-11-25 01:06:40.261	tunai	terverifikasi	\N	\N
c0a7459f-662a-4e66-bed1-d36d3885a72a	d300bfee-c3d2-4fd2-a7ab-095d1012782a	6ffb7f54-3810-4b71-9c89-2bd2cc5f8199	2000	2026-11-07 11:52:07.985	\N	\N	2026-11-25 01:06:40.303	tunai	terverifikasi	\N	\N
\.


--
-- Data for Name: schedule_adjustments; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.schedule_adjustments (id, scope, area_id, original_date, new_date, reason_category, reason_text, created_by, created_at, cancelled_at) FROM stdin;
\.


--
-- Data for Name: pickup_skips; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.pickup_skips (id, record_id, skip_date, reason, created_at, updated_at, adjustment_id, source) FROM stdin;
\.


--
-- Data for Name: roles; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.roles (id, name) FROM stdin;
81f1ae90-f03b-41cb-88ba-d4049227d1d2	admin
43b6ac2f-b765-45bb-b6dc-0731c825a272	collector
\.


--
-- Data for Name: settings; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.settings (key, value, updated_by, updated_at) FROM stdin;
kasbon_limit_amount	10000	10e81db0-2671-4ea0-9611-2164a636643b	2026-11-24 13:12:26.351
\.


--
-- Data for Name: user_roles; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.user_roles (user_id, role_id) FROM stdin;
10e81db0-2671-4ea0-9611-2164a636643b	81f1ae90-f03b-41cb-88ba-d4049227d1d2
6ffb7f54-3810-4b71-9c89-2bd2cc5f8199	43b6ac2f-b765-45bb-b6dc-0731c825a272
de052f0d-c0c0-429b-92ec-fc3811dd974d	43b6ac2f-b765-45bb-b6dc-0731c825a272
\.


--
-- PostgreSQL database dump complete
--

\unrestrict S00xyZfIF6PtPfQ0cPyV8MfI8QvfQPsZ7nZuPZ5ZOpEqJD01CqjrSqDBdiZ5VlR

