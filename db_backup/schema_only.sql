--
-- PostgreSQL database dump
--

\restrict k4HeMpYJlWnf6tBKAqUcok2KGg1m88ECFzLTIcXXwNe9TE70URZv6uLOtNXIshg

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
-- Name: areas; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.areas (
    id text NOT NULL,
    name text NOT NULL,
    collector_id text,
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
    collector_id text NOT NULL,
    default_fee integer DEFAULT 5000 NOT NULL,
    next_due_date date,
    interval_days integer DEFAULT 7 NOT NULL,
    import_batch_id text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL,
    deleted_at timestamp(3) without time zone,
    area_id text,
    route_order integer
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
    updated_at timestamp(3) without time zone NOT NULL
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
-- Name: areas_collector_id_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX areas_collector_id_key ON public.areas USING btree (collector_id);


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
-- Name: areas areas_collector_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.areas
    ADD CONSTRAINT areas_collector_id_fkey FOREIGN KEY (collector_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE SET NULL;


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
    ADD CONSTRAINT payments_record_id_fkey FOREIGN KEY (record_id) REFERENCES public.pickup_records(id) ON UPDATE CASCADE ON DELETE RESTRICT;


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
    ADD CONSTRAINT pickup_skips_record_id_fkey FOREIGN KEY (record_id) REFERENCES public.pickup_records(id) ON UPDATE CASCADE ON DELETE RESTRICT;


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

\unrestrict k4HeMpYJlWnf6tBKAqUcok2KGg1m88ECFzLTIcXXwNe9TE70URZv6uLOtNXIshg

