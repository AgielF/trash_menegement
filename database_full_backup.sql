--
-- PostgreSQL database dump
--

\restrict 6h2ajqiley7IniWkIJxTpvULdNSyzslmL6c9X5EhHuCH5mllYmH5KNJTtF3CwIn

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
-- Name: public; Type: SCHEMA; Schema: -; Owner: postgres
--

-- *not* creating schema, since initdb creates it


ALTER SCHEMA public OWNER TO postgres;

--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: postgres
--

COMMENT ON SCHEMA public IS '';


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: _prisma_migrations; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public._prisma_migrations (
    id character varying(36) NOT NULL,
    checksum character varying(64) NOT NULL,
    finished_at timestamp with time zone,
    migration_name character varying(255) NOT NULL,
    logs text,
    rolled_back_at timestamp with time zone,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    applied_steps_count integer DEFAULT 0 NOT NULL
);


ALTER TABLE public._prisma_migrations OWNER TO postgres;

--
-- Name: area_assignment_history; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.area_assignment_history (
    id text NOT NULL,
    area_id text NOT NULL,
    collector_id text NOT NULL,
    started_at timestamp(3) without time zone NOT NULL,
    ended_at timestamp(3) without time zone,
    changed_by text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.area_assignment_history OWNER TO postgres;

--
-- Name: area_collectors; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.area_collectors (
    id text NOT NULL,
    area_id text NOT NULL,
    collector_id text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.area_collectors OWNER TO postgres;

--
-- Name: areas; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.areas (
    id text NOT NULL,
    name text NOT NULL,
    route_notes text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.areas OWNER TO postgres;

--
-- Name: cash_handovers; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.cash_handovers (
    id text NOT NULL,
    collector_id text NOT NULL,
    amount integer NOT NULL,
    handed_over_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    received_by text NOT NULL,
    note text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    voided_at timestamp(3) without time zone,
    voided_by text,
    void_reason text
);


ALTER TABLE public.cash_handovers OWNER TO postgres;

--
-- Name: collection_sessions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.collection_sessions (
    id text NOT NULL,
    collector_id text NOT NULL,
    session_date date NOT NULL,
    status text DEFAULT 'not_started'::text NOT NULL,
    started_at timestamp(3) without time zone,
    finished_at timestamp(3) without time zone,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.collection_sessions OWNER TO postgres;

--
-- Name: expense_categories; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.expense_categories (
    id text NOT NULL,
    name text NOT NULL,
    kind text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.expense_categories OWNER TO postgres;

--
-- Name: expense_items; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.expense_items (
    id text NOT NULL,
    expense_id text NOT NULL,
    item_name text NOT NULL,
    quantity integer NOT NULL,
    unit text NOT NULL,
    unit_price integer NOT NULL,
    line_total integer NOT NULL
);


ALTER TABLE public.expense_items OWNER TO postgres;

--
-- Name: expense_receipts; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.expense_receipts (
    id text NOT NULL,
    expense_id text NOT NULL,
    file_key text NOT NULL,
    mime_type text NOT NULL,
    size_bytes integer NOT NULL,
    uploaded_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.expense_receipts OWNER TO postgres;

--
-- Name: expenses; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.expenses (
    id text NOT NULL,
    category_id text NOT NULL,
    expense_date date NOT NULL,
    amount integer NOT NULL,
    description text NOT NULL,
    vendor_name text,
    recorded_by text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    voided_at timestamp(3) without time zone,
    voided_by text,
    void_reason text
);


ALTER TABLE public.expenses OWNER TO postgres;

--
-- Name: house_fee_history; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.house_fee_history (
    id text NOT NULL,
    house_id text NOT NULL,
    old_fee integer NOT NULL,
    new_fee integer NOT NULL,
    changed_by text NOT NULL,
    changed_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.house_fee_history OWNER TO postgres;

--
-- Name: houses; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.houses (
    id text NOT NULL,
    owner_name text NOT NULL,
    rt text NOT NULL,
    gang text NOT NULL,
    address_note text,
    collector_id text,
    default_fee integer DEFAULT 5000 NOT NULL,
    next_due_date date,
    interval_days integer DEFAULT 7 NOT NULL,
    import_batch_id text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL,
    deleted_at timestamp(3) without time zone,
    area_id text,
    route_order integer,
    pickup_day integer DEFAULT 6 NOT NULL
);


ALTER TABLE public.houses OWNER TO postgres;

--
-- Name: import_batches; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.import_batches (
    id text NOT NULL,
    uploaded_by text NOT NULL,
    import_type text NOT NULL,
    file_name text NOT NULL,
    file_type text NOT NULL,
    status text NOT NULL,
    total_rows integer NOT NULL,
    success_rows integer NOT NULL,
    failed_rows integer NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.import_batches OWNER TO postgres;

--
-- Name: payments; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.payments (
    id text NOT NULL,
    record_id text NOT NULL,
    received_by text NOT NULL,
    amount integer NOT NULL,
    paid_at timestamp(3) without time zone NOT NULL,
    note text,
    voided_at timestamp(3) without time zone,
    updated_at timestamp(3) without time zone NOT NULL,
    method text DEFAULT 'tunai'::text NOT NULL,
    verification_status text DEFAULT 'terverifikasi'::text NOT NULL,
    verified_by text,
    verified_at timestamp(3) without time zone
);


ALTER TABLE public.payments OWNER TO postgres;

--
-- Name: pickup_records; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.pickup_records (
    id text NOT NULL,
    house_id text NOT NULL,
    collector_id text NOT NULL,
    due_date date NOT NULL,
    pickup_status text DEFAULT 'belum_diambil'::text NOT NULL,
    picked_at timestamp(3) without time zone,
    sacks_count integer,
    calculated_amount integer DEFAULT 0 NOT NULL,
    payment_status text DEFAULT 'belum_bayar'::text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL,
    current_submission_id text,
    validation_status text
);


ALTER TABLE public.pickup_records OWNER TO postgres;

--
-- Name: pickup_skips; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.pickup_skips (
    id text NOT NULL,
    record_id text NOT NULL,
    skip_date date NOT NULL,
    reason text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL,
    adjustment_id text,
    source text DEFAULT 'petugas'::text NOT NULL
);


ALTER TABLE public.pickup_skips OWNER TO postgres;

--
-- Name: pickup_submissions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.pickup_submissions (
    id text NOT NULL,
    record_id text NOT NULL,
    attempt_no integer DEFAULT 1 NOT NULL,
    declared_bags integer DEFAULT 0 NOT NULL,
    rate_per_bag integer DEFAULT 5000 NOT NULL,
    submitted_by text NOT NULL,
    client_captured_at timestamp(3) without time zone,
    photo_key text,
    photo_mime text,
    photo_sha256 text,
    status text DEFAULT 'menunggu_validasi'::text NOT NULL,
    decided_by text,
    decided_at timestamp(3) without time zone,
    reject_reason text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.pickup_submissions OWNER TO postgres;

--
-- Name: roles; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.roles (
    id text NOT NULL,
    name text NOT NULL
);


ALTER TABLE public.roles OWNER TO postgres;

--
-- Name: schedule_adjustments; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.schedule_adjustments (
    id text NOT NULL,
    scope text NOT NULL,
    area_id text,
    original_date date NOT NULL,
    new_date date NOT NULL,
    reason_category text NOT NULL,
    reason_text text NOT NULL,
    created_by text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    cancelled_at timestamp(3) without time zone
);


ALTER TABLE public.schedule_adjustments OWNER TO postgres;

--
-- Name: settings; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.settings (
    key text NOT NULL,
    value text NOT NULL,
    updated_by text NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.settings OWNER TO postgres;

--
-- Name: user_roles; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.user_roles (
    user_id text NOT NULL,
    role_id text NOT NULL
);


ALTER TABLE public.user_roles OWNER TO postgres;

--
-- Name: users; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.users (
    id text NOT NULL,
    full_name text NOT NULL,
    email text NOT NULL,
    password_hash text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    approved_by text,
    approved_at timestamp(3) without time zone,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.users OWNER TO postgres;

--
-- Data for Name: _prisma_migrations; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public._prisma_migrations (id, checksum, finished_at, migration_name, logs, rolled_back_at, started_at, applied_steps_count) FROM stdin;
8ed40d5f-301e-478f-8bae-3b974671cd34	9440e027001595c180f137cc6d61be719f4c432fed1c4383492c8b0c5016467b	2026-11-25 04:02:05.951266+00	20261105054456_init	\N	\N	2026-11-25 04:02:03.868084+00	1
3b1a44af-9799-4493-91d7-adce5fade685	55f2e1c96aa0076271d149b6e2d45d159616a21c7a5cf77cf2ce6cd4cfb41678	2026-11-25 04:02:07.722167+00	20261124090000_fase2_expenses_and_per_sack	\N	\N	2026-11-25 04:02:05.969602+00	1
e1f19ca3-af35-490b-8dd4-486f986f6469	c7b94589a157914f408d18fb139a45a8d9cf42040cc2246383ad61f87d559e6f	2026-11-25 04:02:09.100789+00	20261124115153_add_areas_schedule_adjustments	\N	\N	2026-11-25 04:02:07.740355+00	1
731c672e-c68f-452f-b3e1-7ec65b20a9d1	1e3774b9cc8ae9340776c238cd2587e7dfc0d198ac16b587384f31fef559f306	2026-11-25 04:02:09.172569+00	20261125035357_make_house_collector_optional	\N	\N	2026-11-25 04:02:09.118577+00	1
ebc8aac3-3f3f-4b22-8aa9-1870f10ef641	0f225aca7944206717dbdb8ff50378eadaaf7bef0bcfd1680f21272714b70316	2026-11-25 04:02:09.57635+00	20261125090000_multi_collector_per_area	\N	\N	2026-11-25 04:02:09.191123+00	1
7ea65d8f-f71e-4bcd-b52a-c3def40eba27	7c15c0f5a5c5643cb2e8a0cc5949322f2834312aecda311f27f70c94f0b640ef	2026-12-05 09:07:32.402623+00	20261205090800_add_pickup_day_to_house	\N	\N	2026-12-05 09:07:31.967196+00	1
ff4b639f-0a00-471e-bd5e-730314d8d856	7fb35ce14da3fc5002dc41e25187b72d7d9c4a22374bc11518bf972720a660e8	2026-12-05 22:19:22.105713+00	20261206000000_add_cascade_delete_to_pickup_record	\N	\N	2026-12-05 22:19:21.503376+00	1
13cd2ccb-02c9-4e83-9876-26bbe42cd0c7	f2d1338569bf022bc134810d7babf80fd22b07b3036d9627b5352200ca881141	\N	20261206010000_add_pickup_submissions	A migration failed to apply. New migrations cannot be applied before the error is recovered from. Read more about how to resolve migration issues in a production database: https://pris.ly/d/migrate-resolve\n\nMigration name: 20261206010000_add_pickup_submissions\n\nDatabase error code: 42P07\n\nDatabase error:\nERROR: relation "pickup_submissions" already exists\n\nDbError { severity: "ERROR", parsed_severity: Some(Error), code: SqlState(E42P07), message: "relation \\"pickup_submissions\\" already exists", detail: None, hint: None, position: None, where_: None, schema: None, table: None, column: None, datatype: None, constraint: None, file: Some("heap.c"), line: Some(1167), routine: Some("heap_create_with_catalog") }\n\n   0: sql_schema_connector::apply_migration::apply_script\n           with migration_name="20261206010000_add_pickup_submissions"\n             at schema-engine/connectors/sql-schema-connector/src/apply_migration.rs:106\n   1: schema_core::commands::apply_migrations::Applying migration\n           with migration_name="20261206010000_add_pickup_submissions"\n             at schema-engine/core/src/commands/apply_migrations.rs:91\n   2: schema_core::state::ApplyMigrations\n             at schema-engine/core/src/state.rs:202	2026-12-06 10:00:36.131897+00	2026-12-06 07:55:25.467858+00	0
03b66808-4d78-4a8c-846e-d9ecaba6e173	e4c0d1fd3ac85c2cebf4b42cb930ed1029e9659fd164b3ef424346435c28c1f5	2026-12-06 10:00:46.899496+00	20261206010000_add_pickup_submissions		\N	2026-12-06 10:00:46.899496+00	0
\.


--
-- Data for Name: area_assignment_history; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.area_assignment_history (id, area_id, collector_id, started_at, ended_at, changed_by, created_at) FROM stdin;
8b5f0599-2a81-45b7-b585-3755778c3d3c	a0175b6d-a82f-4653-9ccd-1803f23e152b	76457d5d-34ea-49b8-b688-1f43753cf9b0	2026-11-25 04:49:00.29	2026-11-25 05:01:33.574	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	2026-11-25 04:49:00.29
cfd044fc-cbbe-43dc-82a9-ac8d33dfaa4b	a0175b6d-a82f-4653-9ccd-1803f23e152b	76457d5d-34ea-49b8-b688-1f43753cf9b0	2026-11-25 05:00:38.351	2026-11-25 05:01:33.574	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	2026-11-25 05:00:38.351
bf5ebc7f-e7bb-437c-8071-585574ffdb6e	a0175b6d-a82f-4653-9ccd-1803f23e152b	76457d5d-34ea-49b8-b688-1f43753cf9b0	2026-11-25 05:01:33.576	2026-11-25 05:02:46.264	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	2026-11-25 05:01:33.573
d275dc02-1cae-469e-82cc-98ae3065b248	a0175b6d-a82f-4653-9ccd-1803f23e152b	d7679f3f-df64-485b-9e38-8c4aa620b693	2026-11-25 05:02:46.265	2026-11-25 05:05:05.785	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	2026-11-25 05:02:46.264
d7d2719c-4987-4572-bd4f-b49ea2360cec	a0175b6d-a82f-4653-9ccd-1803f23e152b	76457d5d-34ea-49b8-b688-1f43753cf9b0	2026-11-25 05:05:05.785	2026-11-25 05:24:56.693	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	2026-11-25 05:05:05.785
43d9e603-e3f7-40e0-a8cb-66d8a876bebd	a0175b6d-a82f-4653-9ccd-1803f23e152b	76457d5d-34ea-49b8-b688-1f43753cf9b0	2026-11-25 05:20:56.166	2026-11-25 05:24:56.693	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	2026-11-25 05:20:56.166
95acd99f-85e4-4cf5-ac88-028995fd2a08	a0175b6d-a82f-4653-9ccd-1803f23e152b	f0090fde-95f1-462a-bd15-bd8d6885255f	2026-11-25 06:18:31.174	2026-11-25 06:21:15.523	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	2026-11-25 06:18:31.171
531b0143-07fb-4939-89fe-890fd42bd043	87476c9d-c692-4e04-b42e-98ebb724d198	d7679f3f-df64-485b-9e38-8c4aa620b693	2026-11-25 05:25:25.005	2026-11-25 05:34:43.188	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	2026-11-25 05:25:25.005
8b48c029-1a98-4df3-ae70-0251a24eb489	a0175b6d-a82f-4653-9ccd-1803f23e152b	76457d5d-34ea-49b8-b688-1f43753cf9b0	2026-11-25 05:24:56.846	2026-11-25 05:35:48.274	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	2026-11-25 05:24:56.693
626e4f4f-1676-4fb1-ad1c-65f979d90595	a0175b6d-a82f-4653-9ccd-1803f23e152b	76457d5d-34ea-49b8-b688-1f43753cf9b0	2026-11-25 05:35:48.275	2026-11-25 06:00:16.246	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	2026-11-25 05:35:48.275
92910055-c56e-4a22-a3be-a631fc629227	a0175b6d-a82f-4653-9ccd-1803f23e152b	76457d5d-34ea-49b8-b688-1f43753cf9b0	2026-11-25 05:48:45.653	2026-11-25 06:00:16.246	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	2026-11-25 05:48:45.653
c98a7f0d-73d8-4331-92bb-bcbf5aee7258	a0175b6d-a82f-4653-9ccd-1803f23e152b	d7679f3f-df64-485b-9e38-8c4aa620b693	2026-11-25 06:00:16.248	2026-11-25 06:03:02.864	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	2026-11-25 06:00:16.246
d8d58b87-d1f3-4e38-a65b-b23e3ee19b60	a0175b6d-a82f-4653-9ccd-1803f23e152b	d7679f3f-df64-485b-9e38-8c4aa620b693	2026-11-25 06:03:02.866	2026-11-25 06:03:42.504	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	2026-11-25 06:03:02.864
eefa1430-a600-4700-817c-9e295dfd5b96	87476c9d-c692-4e04-b42e-98ebb724d198	d7679f3f-df64-485b-9e38-8c4aa620b693	2026-11-25 05:34:43.189	2026-11-25 06:08:14.828	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	2026-11-25 05:34:43.188
08dd6d37-abb1-4fec-8c19-2978e407d4ad	a0175b6d-a82f-4653-9ccd-1803f23e152b	f0090fde-95f1-462a-bd15-bd8d6885255f	2026-11-25 06:03:42.506	2026-11-25 06:18:04.724	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	2026-11-25 06:03:42.504
b52c5e3f-ebcd-4efc-9de5-e61885119be1	a0175b6d-a82f-4653-9ccd-1803f23e152b	f0090fde-95f1-462a-bd15-bd8d6885255f	2026-11-25 06:18:04.726	2026-11-25 06:18:12.792	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	2026-11-25 06:18:04.724
c498768a-1f1d-4580-9e13-dc0570d2d44d	a0175b6d-a82f-4653-9ccd-1803f23e152b	f0090fde-95f1-462a-bd15-bd8d6885255f	2026-11-25 06:18:12.795	2026-11-25 06:18:31.171	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	2026-11-25 06:18:12.79
781e8c5a-6c1c-472a-ae17-a144d4e93d2f	a0175b6d-a82f-4653-9ccd-1803f23e152b	f0090fde-95f1-462a-bd15-bd8d6885255f	2026-11-25 06:21:15.524	2026-11-25 06:21:54.386	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	2026-11-25 06:21:15.524
4a606ecf-3a3c-46f3-ad30-5d1f8205d758	a0175b6d-a82f-4653-9ccd-1803f23e152b	f0090fde-95f1-462a-bd15-bd8d6885255f	2026-11-25 06:21:54.388	2026-11-25 06:25:01.323	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	2026-11-25 06:21:54.385
1b1af565-99df-4c0c-accc-c1f48a19ccf8	a0175b6d-a82f-4653-9ccd-1803f23e152b	f0090fde-95f1-462a-bd15-bd8d6885255f	2026-11-25 06:25:01.426	2026-11-25 06:25:23.995	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	2026-11-25 06:25:01.324
e126e925-adf3-4005-9131-9cdfb0c12144	a0175b6d-a82f-4653-9ccd-1803f23e152b	76457d5d-34ea-49b8-b688-1f43753cf9b0	2026-11-25 06:25:23.996	\N	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	2026-11-25 06:25:23.995
8faa3a32-8466-4030-ba30-0943bbf5f9f5	87476c9d-c692-4e04-b42e-98ebb724d198	76457d5d-34ea-49b8-b688-1f43753cf9b0	2026-11-25 06:08:14.829	2026-11-25 07:57:20.171	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	2026-11-25 06:08:14.828
911f35ea-c72f-4abb-9836-55442c99e72d	87476c9d-c692-4e04-b42e-98ebb724d198	76457d5d-34ea-49b8-b688-1f43753cf9b0	2026-11-25 07:57:20.203	\N	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	2026-11-25 07:57:20.171
\.


--
-- Data for Name: area_collectors; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.area_collectors (id, area_id, collector_id, created_at) FROM stdin;
5a4d56ca-f5e1-486e-ac00-a82d08e275a2	87476c9d-c692-4e04-b42e-98ebb724d198	f0090fde-95f1-462a-bd15-bd8d6885255f	2026-11-25 04:02:18.432
bff621e8-9c2a-4906-a141-58b4ac3f3cc7	87476c9d-c692-4e04-b42e-98ebb724d198	d7679f3f-df64-485b-9e38-8c4aa620b693	2026-11-25 05:25:25.005
37001475-8251-4c34-9193-31855a2d9bc3	a0175b6d-a82f-4653-9ccd-1803f23e152b	76457d5d-34ea-49b8-b688-1f43753cf9b0	2026-11-25 05:48:45.653
e8c3e9be-57d8-4b56-8c06-bc31967fe7c4	a0175b6d-a82f-4653-9ccd-1803f23e152b	d7679f3f-df64-485b-9e38-8c4aa620b693	2026-11-25 06:00:16.246
\.


--
-- Data for Name: areas; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.areas (id, name, route_notes, is_active, created_at, updated_at) FROM stdin;
87476c9d-c692-4e04-b42e-98ebb724d198	RT 02	\N	t	2026-11-25 04:02:18.369	2026-11-25 04:02:18.369
a0175b6d-a82f-4653-9ccd-1803f23e152b	RT 03	\N	t	2026-11-25 04:02:18.386	2026-11-25 05:44:42.353
\.


--
-- Data for Name: cash_handovers; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.cash_handovers (id, collector_id, amount, handed_over_at, received_by, note, created_at, voided_at, voided_by, void_reason) FROM stdin;
52bb6759-e7e8-44f7-b02d-370914d3904a	76457d5d-34ea-49b8-b688-1f43753cf9b0	10000	2026-11-30 17:00:00	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	\N	2026-12-01 06:14:10.811	\N	\N	\N
\.


--
-- Data for Name: collection_sessions; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.collection_sessions (id, collector_id, session_date, status, started_at, finished_at, updated_at) FROM stdin;
abc17687-20d9-4057-bfa4-72493dac814d	76457d5d-34ea-49b8-b688-1f43753cf9b0	2026-11-26	in_progress	2026-11-26 12:03:47.254	\N	2026-11-26 12:03:47.254
290f47d0-5b92-4651-a079-d0c0ab8a5c22	76457d5d-34ea-49b8-b688-1f43753cf9b0	2026-11-30	in_progress	2026-11-30 09:43:13.379	\N	2026-11-30 09:43:13.377
59002b07-dae8-468a-8d23-9540374f83a9	76457d5d-34ea-49b8-b688-1f43753cf9b0	2026-12-01	in_progress	2026-12-01 03:07:37.398	\N	2026-12-01 03:07:37.396
2c79cda7-eaba-442a-9064-32c96d612834	76457d5d-34ea-49b8-b688-1f43753cf9b0	2026-12-02	in_progress	2026-12-02 12:42:10.06	\N	2026-12-02 12:42:10.06
fcce0f3d-24ce-409f-a12d-c9cc78394aec	76457d5d-34ea-49b8-b688-1f43753cf9b0	2026-12-03	in_progress	2026-12-03 04:21:07.532	\N	2026-12-03 05:32:13.338
7e6ef539-b402-4cb8-8297-dd3bc1692b5c	76457d5d-34ea-49b8-b688-1f43753cf9b0	2026-12-05	in_progress	2026-12-05 06:51:04.746	\N	2026-12-05 09:29:00.404
791593d1-5fdf-4c00-b8e7-d1cb79ae6fb6	76457d5d-34ea-49b8-b688-1f43753cf9b0	2026-12-06	in_progress	2026-12-05 22:07:11.218	\N	2026-12-05 22:23:23.203
b18f87ed-1452-4945-8a9f-b6b2694ad2c2	f0090fde-95f1-462a-bd15-bd8d6885255f	2026-12-06	in_progress	2026-12-05 22:53:46.002	\N	2026-12-05 22:59:52.924
\.


--
-- Data for Name: expense_categories; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.expense_categories (id, name, kind, is_active, created_at, updated_at) FROM stdin;
514bb957-0507-4ee6-a24f-9411b4270fe4	17 an	operasional	t	2026-12-01 06:11:55.298	2026-12-01 06:13:03.24
8921903f-855a-41fa-bf8d-c27db43380fb	oprasional mingguan	operasional	t	2026-12-01 11:23:43.089	2026-12-01 11:23:43.089
\.


--
-- Data for Name: expense_items; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.expense_items (id, expense_id, item_name, quantity, unit, unit_price, line_total) FROM stdin;
c03eb4b3-f773-47a8-b61d-13cea12efdd8	f7eb56b7-dc10-4792-a347-c5cf7f1b6f2e	kertas nasi	10	pcs	1000	10000
\.


--
-- Data for Name: expense_receipts; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.expense_receipts (id, expense_id, file_key, mime_type, size_bytes, uploaded_at) FROM stdin;
\.


--
-- Data for Name: expenses; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.expenses (id, category_id, expense_date, amount, description, vendor_name, recorded_by, created_at, voided_at, voided_by, void_reason) FROM stdin;
f7eb56b7-dc10-4792-a347-c5cf7f1b6f2e	514bb957-0507-4ee6-a24f-9411b4270fe4	2026-12-02	10000	membeli perlengkapan maulid	rukun ikhtiar	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	2026-12-02 12:17:37.769	2026-12-02 12:22:18.139	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	assas
9bc943b6-48f3-416a-b4ad-bc6147a9b9ac	514bb957-0507-4ee6-a24f-9411b4270fe4	2026-12-01	20000	membeli perlengkapan 17 an	\N	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	2026-12-01 06:11:59.336	2026-12-05 07:41:27.085	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	Dihapus oleh admin
219d8c83-54f1-4a3c-a334-41a75f337b57	8921903f-855a-41fa-bf8d-c27db43380fb	2026-12-01	50000	membeli karung sebanyak 5 pcs	\N	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	2026-12-01 11:24:19.798	2026-12-05 07:41:31.833	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	Dibatalkan karena diedit
09551c40-85cd-4568-a4d2-455fe58b807e	514bb957-0507-4ee6-a24f-9411b4270fe4	2026-12-01	50000	membeli karung sebanyak 5 pcs	\N	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	2026-12-05 07:41:31.831	2026-12-05 07:41:35.702	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	Dihapus oleh admin
\.


--
-- Data for Name: house_fee_history; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.house_fee_history (id, house_id, old_fee, new_fee, changed_by, changed_at) FROM stdin;
\.


--
-- Data for Name: houses; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.houses (id, owner_name, rt, gang, address_note, collector_id, default_fee, next_due_date, interval_days, import_batch_id, is_active, created_at, updated_at, deleted_at, area_id, route_order, pickup_day) FROM stdin;
a1400000-0000-4000-8000-000000000003	Pak Lurah	01	Gang Kenanga	\N	f0090fde-95f1-462a-bd15-bd8d6885255f	5000	2026-11-26	7	\N	f	2026-11-25 04:02:18.492	2026-11-25 08:05:14.774	2026-11-25 06:41:09.242	\N	2	6
c5c52ac8-f8f7-43e7-b8ab-b1ebaa0c778f	Bu Isma	RT 03	mekar	\N	76457d5d-34ea-49b8-b688-1f43753cf9b0	5000	2026-12-09	7	\N	t	2026-11-25 04:34:31.273	2026-12-02 12:42:10.06	\N	a0175b6d-a82f-4653-9ccd-1803f23e152b	\N	6
9447897f-23ab-4954-8ba3-fdf1724c30e1	Bu Sopian	RT 02	mekar	\N	f0090fde-95f1-462a-bd15-bd8d6885255f	5000	2026-12-09	7	\N	t	2026-11-25 04:34:15.28	2026-12-05 22:32:39.686	\N	87476c9d-c692-4e04-b42e-98ebb724d198	\N	6
a1400000-0000-4000-8000-000000000001	Ibu Siti	02	Gang Mawar	\N	f0090fde-95f1-462a-bd15-bd8d6885255f	5000	2026-12-06	7	\N	t	2026-11-25 04:02:18.469	2026-12-05 22:53:11.248	\N	87476c9d-c692-4e04-b42e-98ebb724d198	1	0
\.


--
-- Data for Name: import_batches; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.import_batches (id, uploaded_by, import_type, file_name, file_type, status, total_rows, success_rows, failed_rows, created_at) FROM stdin;
\.


--
-- Data for Name: payments; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.payments (id, record_id, received_by, amount, paid_at, note, voided_at, updated_at, method, verification_status, verified_by, verified_at) FROM stdin;
\.


--
-- Data for Name: pickup_records; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.pickup_records (id, house_id, collector_id, due_date, pickup_status, picked_at, sacks_count, calculated_amount, payment_status, created_at, updated_at, current_submission_id, validation_status) FROM stdin;
746b309b-ddb9-4da7-9ea3-b8ec8ef6e26e	a1400000-0000-4000-8000-000000000001	f0090fde-95f1-462a-bd15-bd8d6885255f	2026-12-06	belum_diambil	\N	\N	0	belum_bayar	2026-12-05 22:53:46.002	2026-12-05 22:53:46.002	\N	\N
\.


--
-- Data for Name: pickup_skips; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.pickup_skips (id, record_id, skip_date, reason, created_at, updated_at, adjustment_id, source) FROM stdin;
\.


--
-- Data for Name: pickup_submissions; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.pickup_submissions (id, record_id, attempt_no, declared_bags, rate_per_bag, submitted_by, client_captured_at, photo_key, photo_mime, photo_sha256, status, decided_by, decided_at, reject_reason, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: roles; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.roles (id, name) FROM stdin;
1456d6f6-a9c6-4b28-817f-f38a2dd69ec4	admin
261d0bd0-6ef7-4188-98ad-22359f72a37c	collector
\.


--
-- Data for Name: schedule_adjustments; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.schedule_adjustments (id, scope, area_id, original_date, new_date, reason_category, reason_text, created_by, created_at, cancelled_at) FROM stdin;
2c03ad66-bb45-40b4-9c74-3a47f7f8d29e	all	\N	2026-12-05	2026-12-06	libur	acara RT	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	2026-12-02 12:34:15.484	2026-12-02 12:42:50.305
d73bc3c8-5941-437a-a8f1-e4b97602c4d9	all	\N	2026-12-02	2026-12-03	cuaca	hujan	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	2026-12-02 12:43:08.608	\N
46ab8aad-4ba1-4e3b-9cbd-d4514ab2a344	all	\N	2026-12-03	2026-12-05	cuaca	hujan deras	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	2026-12-03 04:20:43.114	2026-12-03 05:30:49.858
6137f386-ce81-418f-aa6b-c2feb41b99a5	all	\N	2026-12-03	2026-12-04	cuaca	hujan	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	2026-12-03 05:31:26.673	\N
c332ce7d-7fb6-442a-8228-55b1fdd96e01	all	\N	2026-12-05	2026-12-07	libur	liburr	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	2026-12-05 09:29:51.897	\N
\.


--
-- Data for Name: settings; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.settings (key, value, updated_by, updated_at) FROM stdin;
kasbon_limit_amount	10000	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	2026-11-25 04:02:18.334
\.


--
-- Data for Name: user_roles; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.user_roles (user_id, role_id) FROM stdin;
3827887b-eda4-4b43-9a82-3c1ed1a3fe24	1456d6f6-a9c6-4b28-817f-f38a2dd69ec4
76457d5d-34ea-49b8-b688-1f43753cf9b0	261d0bd0-6ef7-4188-98ad-22359f72a37c
d7679f3f-df64-485b-9e38-8c4aa620b693	261d0bd0-6ef7-4188-98ad-22359f72a37c
f0090fde-95f1-462a-bd15-bd8d6885255f	261d0bd0-6ef7-4188-98ad-22359f72a37c
\.


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.users (id, full_name, email, password_hash, status, approved_by, approved_at, created_at, updated_at) FROM stdin;
3827887b-eda4-4b43-9a82-3c1ed1a3fe24	Admin Utama	admin@bersihku.com	$2b$10$nYSh2MP9JKoVU0fdHrbbAOdQQtarvd4/4XZSkw0exy40V53SFwoDC	approved	\N	2026-11-25 04:02:17.351	2026-11-25 04:02:17.353	2026-11-25 04:02:17.353
76457d5d-34ea-49b8-b688-1f43753cf9b0	Agiel	agiel@example.com	$2b$10$ffvicMBxdPUdzVklS/Wq2.pv9IFVe0Dv16BPyipNgyDGRx7m3Bso2	approved	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	2026-11-25 04:02:17.422	2026-11-25 04:02:17.423	2026-11-25 04:02:17.423
d7679f3f-df64-485b-9e38-8c4aa620b693	Budi	budi@example.com	$2b$10$ffvicMBxdPUdzVklS/Wq2.pv9IFVe0Dv16BPyipNgyDGRx7m3Bso2	approved	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	2026-11-25 04:02:17.436	2026-11-25 04:02:17.437	2026-11-25 04:02:17.437
f0090fde-95f1-462a-bd15-bd8d6885255f	Citra	citra@example.com	$2b$10$ffvicMBxdPUdzVklS/Wq2.pv9IFVe0Dv16BPyipNgyDGRx7m3Bso2	approved	3827887b-eda4-4b43-9a82-3c1ed1a3fe24	2026-11-25 04:02:17.449	2026-11-25 04:02:17.451	2026-11-25 04:02:17.451
\.


--
-- Name: _prisma_migrations _prisma_migrations_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public._prisma_migrations
    ADD CONSTRAINT _prisma_migrations_pkey PRIMARY KEY (id);


--
-- Name: area_assignment_history area_assignment_history_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.area_assignment_history
    ADD CONSTRAINT area_assignment_history_pkey PRIMARY KEY (id);


--
-- Name: area_collectors area_collectors_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.area_collectors
    ADD CONSTRAINT area_collectors_pkey PRIMARY KEY (id);


--
-- Name: areas areas_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.areas
    ADD CONSTRAINT areas_pkey PRIMARY KEY (id);


--
-- Name: cash_handovers cash_handovers_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.cash_handovers
    ADD CONSTRAINT cash_handovers_pkey PRIMARY KEY (id);


--
-- Name: collection_sessions collection_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.collection_sessions
    ADD CONSTRAINT collection_sessions_pkey PRIMARY KEY (id);


--
-- Name: expense_categories expense_categories_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.expense_categories
    ADD CONSTRAINT expense_categories_pkey PRIMARY KEY (id);


--
-- Name: expense_items expense_items_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.expense_items
    ADD CONSTRAINT expense_items_pkey PRIMARY KEY (id);


--
-- Name: expense_receipts expense_receipts_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.expense_receipts
    ADD CONSTRAINT expense_receipts_pkey PRIMARY KEY (id);


--
-- Name: expenses expenses_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.expenses
    ADD CONSTRAINT expenses_pkey PRIMARY KEY (id);


--
-- Name: house_fee_history house_fee_history_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.house_fee_history
    ADD CONSTRAINT house_fee_history_pkey PRIMARY KEY (id);


--
-- Name: houses houses_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.houses
    ADD CONSTRAINT houses_pkey PRIMARY KEY (id);


--
-- Name: import_batches import_batches_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.import_batches
    ADD CONSTRAINT import_batches_pkey PRIMARY KEY (id);


--
-- Name: payments payments_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_pkey PRIMARY KEY (id);


--
-- Name: pickup_records pickup_records_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.pickup_records
    ADD CONSTRAINT pickup_records_pkey PRIMARY KEY (id);


--
-- Name: pickup_skips pickup_skips_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.pickup_skips
    ADD CONSTRAINT pickup_skips_pkey PRIMARY KEY (id);


--
-- Name: pickup_submissions pickup_submissions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.pickup_submissions
    ADD CONSTRAINT pickup_submissions_pkey PRIMARY KEY (id);


--
-- Name: roles roles_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_pkey PRIMARY KEY (id);


--
-- Name: schedule_adjustments schedule_adjustments_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.schedule_adjustments
    ADD CONSTRAINT schedule_adjustments_pkey PRIMARY KEY (id);


--
-- Name: settings settings_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.settings
    ADD CONSTRAINT settings_pkey PRIMARY KEY (key);


--
-- Name: user_roles user_roles_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_pkey PRIMARY KEY (user_id, role_id);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: area_assignment_history_area_id_started_at_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX area_assignment_history_area_id_started_at_idx ON public.area_assignment_history USING btree (area_id, started_at);


--
-- Name: area_collectors_area_id_collector_id_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX area_collectors_area_id_collector_id_key ON public.area_collectors USING btree (area_id, collector_id);


--
-- Name: area_collectors_area_id_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX area_collectors_area_id_idx ON public.area_collectors USING btree (area_id);


--
-- Name: area_collectors_collector_id_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX area_collectors_collector_id_idx ON public.area_collectors USING btree (collector_id);


--
-- Name: areas_name_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX areas_name_key ON public.areas USING btree (name);


--
-- Name: cash_handovers_collector_id_handed_over_at_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX cash_handovers_collector_id_handed_over_at_idx ON public.cash_handovers USING btree (collector_id, handed_over_at);


--
-- Name: cash_handovers_voided_at_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX cash_handovers_voided_at_idx ON public.cash_handovers USING btree (voided_at);


--
-- Name: collection_sessions_collector_id_session_date_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX collection_sessions_collector_id_session_date_key ON public.collection_sessions USING btree (collector_id, session_date);


--
-- Name: expense_categories_is_active_name_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX expense_categories_is_active_name_idx ON public.expense_categories USING btree (is_active, name);


--
-- Name: expense_categories_name_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX expense_categories_name_key ON public.expense_categories USING btree (name);


--
-- Name: expense_items_expense_id_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX expense_items_expense_id_idx ON public.expense_items USING btree (expense_id);


--
-- Name: expense_receipts_expense_id_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX expense_receipts_expense_id_idx ON public.expense_receipts USING btree (expense_id);


--
-- Name: expenses_category_id_expense_date_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX expenses_category_id_expense_date_idx ON public.expenses USING btree (category_id, expense_date);


--
-- Name: expenses_expense_date_voided_at_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX expenses_expense_date_voided_at_idx ON public.expenses USING btree (expense_date, voided_at);


--
-- Name: houses_area_id_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX houses_area_id_idx ON public.houses USING btree (area_id);


--
-- Name: houses_collector_id_is_active_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX houses_collector_id_is_active_idx ON public.houses USING btree (collector_id, is_active);


--
-- Name: houses_collector_id_next_due_date_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX houses_collector_id_next_due_date_idx ON public.houses USING btree (collector_id, next_due_date);


--
-- Name: payments_method_verification_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX payments_method_verification_status_idx ON public.payments USING btree (method, verification_status);


--
-- Name: payments_received_by_paid_at_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX payments_received_by_paid_at_idx ON public.payments USING btree (received_by, paid_at);


--
-- Name: payments_record_id_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX payments_record_id_idx ON public.payments USING btree (record_id);


--
-- Name: pickup_records_collector_id_picked_at_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX pickup_records_collector_id_picked_at_idx ON public.pickup_records USING btree (collector_id, picked_at);


--
-- Name: pickup_records_collector_id_pickup_status_due_date_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX pickup_records_collector_id_pickup_status_due_date_idx ON public.pickup_records USING btree (collector_id, pickup_status, due_date);


--
-- Name: pickup_records_current_submission_id_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX pickup_records_current_submission_id_key ON public.pickup_records USING btree (current_submission_id);


--
-- Name: pickup_records_house_id_due_date_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX pickup_records_house_id_due_date_key ON public.pickup_records USING btree (house_id, due_date);


--
-- Name: pickup_records_house_id_pickup_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX pickup_records_house_id_pickup_status_idx ON public.pickup_records USING btree (house_id, pickup_status);


--
-- Name: pickup_skips_record_id_skip_date_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX pickup_skips_record_id_skip_date_key ON public.pickup_skips USING btree (record_id, skip_date);


--
-- Name: pickup_submissions_record_id_attempt_no_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX pickup_submissions_record_id_attempt_no_key ON public.pickup_submissions USING btree (record_id, attempt_no);


--
-- Name: pickup_submissions_record_id_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX pickup_submissions_record_id_idx ON public.pickup_submissions USING btree (record_id);


--
-- Name: pickup_submissions_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX pickup_submissions_status_idx ON public.pickup_submissions USING btree (status);


--
-- Name: pickup_submissions_submitted_by_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX pickup_submissions_submitted_by_idx ON public.pickup_submissions USING btree (submitted_by);


--
-- Name: roles_name_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX roles_name_key ON public.roles USING btree (name);


--
-- Name: schedule_adjustments_original_date_scope_area_id_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX schedule_adjustments_original_date_scope_area_id_idx ON public.schedule_adjustments USING btree (original_date, scope, area_id);


--
-- Name: users_email_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX users_email_key ON public.users USING btree (email);


--
-- Name: area_assignment_history area_assignment_history_area_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.area_assignment_history
    ADD CONSTRAINT area_assignment_history_area_id_fkey FOREIGN KEY (area_id) REFERENCES public.areas(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: area_assignment_history area_assignment_history_changed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.area_assignment_history
    ADD CONSTRAINT area_assignment_history_changed_by_fkey FOREIGN KEY (changed_by) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: area_assignment_history area_assignment_history_collector_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.area_assignment_history
    ADD CONSTRAINT area_assignment_history_collector_id_fkey FOREIGN KEY (collector_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: area_collectors area_collectors_area_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.area_collectors
    ADD CONSTRAINT area_collectors_area_id_fkey FOREIGN KEY (area_id) REFERENCES public.areas(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: area_collectors area_collectors_collector_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.area_collectors
    ADD CONSTRAINT area_collectors_collector_id_fkey FOREIGN KEY (collector_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: cash_handovers cash_handovers_collector_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.cash_handovers
    ADD CONSTRAINT cash_handovers_collector_id_fkey FOREIGN KEY (collector_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: cash_handovers cash_handovers_received_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.cash_handovers
    ADD CONSTRAINT cash_handovers_received_by_fkey FOREIGN KEY (received_by) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: cash_handovers cash_handovers_voided_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.cash_handovers
    ADD CONSTRAINT cash_handovers_voided_by_fkey FOREIGN KEY (voided_by) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: collection_sessions collection_sessions_collector_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.collection_sessions
    ADD CONSTRAINT collection_sessions_collector_id_fkey FOREIGN KEY (collector_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: expense_items expense_items_expense_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.expense_items
    ADD CONSTRAINT expense_items_expense_id_fkey FOREIGN KEY (expense_id) REFERENCES public.expenses(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: expense_receipts expense_receipts_expense_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.expense_receipts
    ADD CONSTRAINT expense_receipts_expense_id_fkey FOREIGN KEY (expense_id) REFERENCES public.expenses(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: expenses expenses_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.expenses
    ADD CONSTRAINT expenses_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.expense_categories(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: expenses expenses_recorded_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.expenses
    ADD CONSTRAINT expenses_recorded_by_fkey FOREIGN KEY (recorded_by) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: expenses expenses_voided_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.expenses
    ADD CONSTRAINT expenses_voided_by_fkey FOREIGN KEY (voided_by) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: house_fee_history house_fee_history_changed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.house_fee_history
    ADD CONSTRAINT house_fee_history_changed_by_fkey FOREIGN KEY (changed_by) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: house_fee_history house_fee_history_house_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.house_fee_history
    ADD CONSTRAINT house_fee_history_house_id_fkey FOREIGN KEY (house_id) REFERENCES public.houses(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: houses houses_area_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.houses
    ADD CONSTRAINT houses_area_id_fkey FOREIGN KEY (area_id) REFERENCES public.areas(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: houses houses_collector_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.houses
    ADD CONSTRAINT houses_collector_id_fkey FOREIGN KEY (collector_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: houses houses_import_batch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.houses
    ADD CONSTRAINT houses_import_batch_id_fkey FOREIGN KEY (import_batch_id) REFERENCES public.import_batches(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: import_batches import_batches_uploaded_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.import_batches
    ADD CONSTRAINT import_batches_uploaded_by_fkey FOREIGN KEY (uploaded_by) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: payments payments_received_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_received_by_fkey FOREIGN KEY (received_by) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: payments payments_record_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_record_id_fkey FOREIGN KEY (record_id) REFERENCES public.pickup_records(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: payments payments_verified_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_verified_by_fkey FOREIGN KEY (verified_by) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: pickup_records pickup_records_collector_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.pickup_records
    ADD CONSTRAINT pickup_records_collector_id_fkey FOREIGN KEY (collector_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: pickup_records pickup_records_current_submission_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.pickup_records
    ADD CONSTRAINT pickup_records_current_submission_id_fkey FOREIGN KEY (current_submission_id) REFERENCES public.pickup_submissions(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: pickup_records pickup_records_house_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.pickup_records
    ADD CONSTRAINT pickup_records_house_id_fkey FOREIGN KEY (house_id) REFERENCES public.houses(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: pickup_skips pickup_skips_adjustment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.pickup_skips
    ADD CONSTRAINT pickup_skips_adjustment_id_fkey FOREIGN KEY (adjustment_id) REFERENCES public.schedule_adjustments(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: pickup_skips pickup_skips_record_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.pickup_skips
    ADD CONSTRAINT pickup_skips_record_id_fkey FOREIGN KEY (record_id) REFERENCES public.pickup_records(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: pickup_submissions pickup_submissions_record_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.pickup_submissions
    ADD CONSTRAINT pickup_submissions_record_id_fkey FOREIGN KEY (record_id) REFERENCES public.pickup_records(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: schedule_adjustments schedule_adjustments_area_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.schedule_adjustments
    ADD CONSTRAINT schedule_adjustments_area_id_fkey FOREIGN KEY (area_id) REFERENCES public.areas(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: schedule_adjustments schedule_adjustments_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.schedule_adjustments
    ADD CONSTRAINT schedule_adjustments_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: settings settings_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.settings
    ADD CONSTRAINT settings_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: user_roles user_roles_role_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_role_id_fkey FOREIGN KEY (role_id) REFERENCES public.roles(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: user_roles user_roles_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: users users_approved_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: SCHEMA public; Type: ACL; Schema: -; Owner: postgres
--

REVOKE USAGE ON SCHEMA public FROM PUBLIC;


--
-- PostgreSQL database dump complete
--

\unrestrict 6h2ajqiley7IniWkIJxTpvULdNSyzslmL6c9X5EhHuCH5mllYmH5KNJTtF3CwIn

