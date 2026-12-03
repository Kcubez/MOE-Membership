--
-- PostgreSQL database dump
--

\restrict HLZHlTJkgZMBOwtttHvPcbg93mU3eSOX4dYxSYSdAAi3ha6A4VmxldWQgvA24mw

-- Dumped from database version 18.7 (3190d2f)
-- Dumped by pg_dump version 18.7 (Homebrew)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: btree_gist; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA public;


--
-- Name: EXTENSION btree_gist; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION btree_gist IS 'support for indexing common datatypes in GiST';


--
-- Name: moe_attendance_accounting(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.moe_attendance_accounting() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE m memberships; meetup_date DATE;
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Attendance history cannot be deleted' USING ERRCODE='23514'; END IF;
 IF TG_OP='INSERT' THEN
  IF NEW."cancelledAt" IS NOT NULL THEN RAISE EXCEPTION 'New attendance must be effective' USING ERRCODE='23514'; END IF;
  SELECT * INTO m FROM memberships WHERE id=NEW."membershipId" FOR UPDATE;
  SELECT "meetupDate" INTO meetup_date FROM meetup_sessions WHERE id=NEW."sessionId";
  IF m.id IS NULL OR m."cancelledAt" IS NOT NULL OR meetup_date < m."startDate" OR meetup_date > m."endDate" OR (NEW."occurredAt" AT TIME ZONE 'Asia/Yangon')::date <> meetup_date THEN
   RAISE EXCEPTION 'Attendance is outside the eligible period' USING ERRCODE='23514';
  END IF;
  UPDATE memberships SET "usedVisits"="usedVisits"+1, version=version+1,"updatedAt"=clock_timestamp() WHERE id=NEW."membershipId" AND "usedVisits"<"totalVisits";
  IF NOT FOUND THEN RAISE EXCEPTION 'No visits remaining' USING ERRCODE='23514'; END IF;
 ELSE
  IF ROW(NEW.id,NEW."userId",NEW."planId",NEW."membershipId",NEW."sessionId",NEW."occurredAt",NEW."recordedAt",NEW."recordedById",NEW.method) IS DISTINCT FROM ROW(OLD.id,OLD."userId",OLD."planId",OLD."membershipId",OLD."sessionId",OLD."occurredAt",OLD."recordedAt",OLD."recordedById",OLD.method) THEN RAISE EXCEPTION 'Attendance facts are immutable' USING ERRCODE='23514'; END IF;
  IF OLD."cancelledAt" IS NOT NULL AND ROW(NEW."cancelledAt",NEW."cancelledById",NEW."cancellationReason") IS DISTINCT FROM ROW(OLD."cancelledAt",OLD."cancelledById",OLD."cancellationReason") THEN RAISE EXCEPTION 'Cancellation is immutable' USING ERRCODE='23514'; END IF;
  IF OLD."cancelledAt" IS NULL AND NEW."cancelledAt" IS NOT NULL THEN UPDATE memberships SET "usedVisits"="usedVisits"-1,version=version+1,"updatedAt"=clock_timestamp() WHERE id=OLD."membershipId"; END IF;
 END IF;
 RETURN NEW;
END;
$$;


--
-- Name: moe_provision_member_profile(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.moe_provision_member_profile() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  INSERT INTO "member_profiles" ("userId") VALUES (NEW."id") ON CONFLICT ("userId") DO NOTHING;
  RETURN NEW;
END;
$$;


--
-- Name: moe_provision_member_qr(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.moe_provision_member_qr() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
 INSERT INTO member_qr ("userId") VALUES (NEW.id);
 RETURN NEW;
END;
$$;


--
-- Name: moe_validate_session_epoch(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.moe_validate_session_epoch() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE account_enabled BOOLEAN; account_version INTEGER;
BEGIN
 SELECT enabled, "authVersion" INTO account_enabled, account_version FROM "moe_auth_user" WHERE id=NEW."userId" FOR UPDATE;
 IF NOT FOUND OR NOT account_enabled OR account_version <> NEW."authVersion" THEN
   RAISE EXCEPTION 'Session account state changed' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: _prisma_migrations; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: account_audit; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.account_audit (
    id text NOT NULL,
    "actorId" text,
    "targetId" text NOT NULL,
    action text NOT NULL,
    reason text NOT NULL,
    before jsonb,
    after jsonb,
    "createdAt" timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: attendance; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.attendance (
    id text NOT NULL,
    "userId" text NOT NULL,
    "planId" text NOT NULL,
    "membershipId" text NOT NULL,
    "sessionId" text NOT NULL,
    "occurredAt" timestamp(6) with time zone NOT NULL,
    "recordedAt" timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "recordedById" text NOT NULL,
    method text DEFAULT 'scan'::text NOT NULL,
    "cancelledAt" timestamp(6) with time zone,
    "cancelledById" text,
    "cancellationReason" text,
    CONSTRAINT attendance_cancel_check CHECK (((("cancelledAt" IS NULL) AND ("cancelledById" IS NULL) AND ("cancellationReason" IS NULL)) OR (("cancelledAt" IS NOT NULL) AND ("cancelledById" IS NOT NULL) AND ("cancellationReason" IS NOT NULL) AND (length(btrim("cancellationReason")) > 0)))),
    CONSTRAINT attendance_method_check CHECK ((method = ANY (ARRAY['scan'::text, 'backfill'::text])))
);


--
-- Name: check_in_operations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.check_in_operations (
    "actorId" text NOT NULL,
    "requestId" uuid NOT NULL,
    fingerprint text NOT NULL,
    "attendanceId" text NOT NULL,
    result jsonb NOT NULL,
    "createdAt" timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: domain_audit; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.domain_audit (
    id text NOT NULL,
    "entityType" text NOT NULL,
    "entityId" text NOT NULL,
    "actorId" text NOT NULL,
    "actorName" text NOT NULL,
    action text NOT NULL,
    reason text NOT NULL,
    before jsonb,
    after jsonb,
    "createdAt" timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT domain_audit_reason_check CHECK ((length(btrim(reason)) > 0))
);


--
-- Name: meetup_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.meetup_sessions (
    id text NOT NULL,
    name text NOT NULL,
    "planId" text NOT NULL,
    "meetupDate" date NOT NULL,
    open boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    "createdAt" timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT meetup_sessions_name_check CHECK (((length(btrim(name)) >= 1) AND (length(btrim(name)) <= 120))),
    CONSTRAINT meetup_sessions_version_check CHECK ((version >= 1))
);


--
-- Name: meetup_staff; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.meetup_staff (
    "sessionId" text NOT NULL,
    "userId" text NOT NULL
);


--
-- Name: member_profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.member_profiles (
    "memberNumber" integer NOT NULL,
    "userId" text NOT NULL,
    language text DEFAULT 'en'::text NOT NULL,
    CONSTRAINT member_profiles_language_check CHECK ((language = ANY (ARRAY['en'::text, 'my'::text])))
);


--
-- Name: member_profiles_memberNumber_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."member_profiles_memberNumber_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: member_profiles_memberNumber_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."member_profiles_memberNumber_seq" OWNED BY public.member_profiles."memberNumber";


--
-- Name: member_qr; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.member_qr (
    "userId" text NOT NULL,
    "credentialId" uuid DEFAULT gen_random_uuid() NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    "updatedAt" timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT member_qr_version_check CHECK ((version >= 1))
);


--
-- Name: memberships; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.memberships (
    id text NOT NULL,
    "userId" text NOT NULL,
    "planId" text NOT NULL,
    "startDate" date NOT NULL,
    "endDate" date NOT NULL,
    "totalVisits" integer NOT NULL,
    "usedVisits" integer DEFAULT 0 NOT NULL,
    "cancelledAt" timestamp(6) with time zone,
    "cancellationReason" text,
    version integer DEFAULT 1 NOT NULL,
    "renewedFromId" text,
    "createdAt" timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT memberships_cancel_check CHECK (((("cancelledAt" IS NULL) AND ("cancellationReason" IS NULL)) OR (("cancelledAt" IS NOT NULL) AND (length(btrim("cancellationReason")) > 0) AND ("cancellationReason" IS NOT NULL)))),
    CONSTRAINT memberships_dates_check CHECK (("endDate" >= "startDate")),
    CONSTRAINT "memberships_totalVisits_check" CHECK (("totalVisits" >= 1)),
    CONSTRAINT memberships_version_check CHECK ((version >= 1)),
    CONSTRAINT memberships_visits_check CHECK ((("usedVisits" >= 0) AND ("usedVisits" <= "totalVisits")))
);


--
-- Name: moe_auth_account; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.moe_auth_account (
    id text NOT NULL,
    "accountId" text NOT NULL,
    "providerId" text NOT NULL,
    "userId" text NOT NULL,
    "accessToken" text,
    "refreshToken" text,
    "idToken" text,
    "accessTokenExpiresAt" timestamp with time zone,
    "refreshTokenExpiresAt" timestamp with time zone,
    scope text,
    password text,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp with time zone NOT NULL
);


--
-- Name: moe_auth_rate_limit; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.moe_auth_rate_limit (
    id text NOT NULL,
    key text NOT NULL,
    count integer NOT NULL,
    "lastRequest" bigint NOT NULL
);


--
-- Name: moe_auth_session; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.moe_auth_session (
    id text NOT NULL,
    "expiresAt" timestamp with time zone NOT NULL,
    token text NOT NULL,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp with time zone NOT NULL,
    "ipAddress" text,
    "userAgent" text,
    "userId" text NOT NULL,
    "authVersion" integer DEFAULT 0 NOT NULL
);


--
-- Name: moe_auth_user; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.moe_auth_user (
    id text NOT NULL,
    name text NOT NULL,
    email text NOT NULL,
    "emailVerified" boolean NOT NULL,
    image text,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    phone text,
    role text NOT NULL,
    enabled boolean NOT NULL,
    "mustChangePassword" boolean DEFAULT false NOT NULL,
    "authVersion" integer DEFAULT 0 NOT NULL,
    CONSTRAINT moe_auth_user_role_check CHECK ((role = ANY (ARRAY['member'::text, 'admin'::text, 'super_admin'::text])))
);


--
-- Name: moe_auth_verification; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.moe_auth_verification (
    id text NOT NULL,
    identifier text NOT NULL,
    value text NOT NULL,
    "expiresAt" timestamp with time zone NOT NULL,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: plans; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.plans (
    id text NOT NULL,
    name text NOT NULL,
    description text NOT NULL,
    benefits text NOT NULL,
    archived boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    "createdAt" timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "trashedAt" timestamp(6) with time zone,
    CONSTRAINT plans_version_check CHECK ((version >= 1))
);


--
-- Name: telegram_member_links; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.telegram_member_links (
    "telegramId" text NOT NULL,
    "userId" text NOT NULL,
    "authVersion" integer NOT NULL
);


--
-- Name: member_profiles memberNumber; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member_profiles ALTER COLUMN "memberNumber" SET DEFAULT nextval('public."member_profiles_memberNumber_seq"'::regclass);


--
-- Name: _prisma_migrations _prisma_migrations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._prisma_migrations
    ADD CONSTRAINT _prisma_migrations_pkey PRIMARY KEY (id);


--
-- Name: account_audit account_audit_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.account_audit
    ADD CONSTRAINT account_audit_pkey PRIMARY KEY (id);


--
-- Name: attendance attendance_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance
    ADD CONSTRAINT attendance_pkey PRIMARY KEY (id);


--
-- Name: check_in_operations check_in_operations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.check_in_operations
    ADD CONSTRAINT check_in_operations_pkey PRIMARY KEY ("actorId", "requestId");


--
-- Name: domain_audit domain_audit_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.domain_audit
    ADD CONSTRAINT domain_audit_pkey PRIMARY KEY (id);


--
-- Name: meetup_sessions meetup_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.meetup_sessions
    ADD CONSTRAINT meetup_sessions_pkey PRIMARY KEY (id);


--
-- Name: meetup_staff meetup_staff_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.meetup_staff
    ADD CONSTRAINT meetup_staff_pkey PRIMARY KEY ("sessionId", "userId");


--
-- Name: member_profiles member_profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member_profiles
    ADD CONSTRAINT member_profiles_pkey PRIMARY KEY ("memberNumber");


--
-- Name: member_qr member_qr_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member_qr
    ADD CONSTRAINT member_qr_pkey PRIMARY KEY ("userId");


--
-- Name: memberships memberships_no_overlap; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.memberships
    ADD CONSTRAINT memberships_no_overlap EXCLUDE USING gist ("userId" WITH =, "planId" WITH =, daterange("startDate", "endDate", '[]'::text) WITH &&) WHERE (("cancelledAt" IS NULL));


--
-- Name: memberships memberships_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.memberships
    ADD CONSTRAINT memberships_pkey PRIMARY KEY (id);


--
-- Name: moe_auth_account moe_auth_account_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.moe_auth_account
    ADD CONSTRAINT moe_auth_account_pkey PRIMARY KEY (id);


--
-- Name: moe_auth_rate_limit moe_auth_rate_limit_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.moe_auth_rate_limit
    ADD CONSTRAINT moe_auth_rate_limit_key_key UNIQUE (key);


--
-- Name: moe_auth_rate_limit moe_auth_rate_limit_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.moe_auth_rate_limit
    ADD CONSTRAINT moe_auth_rate_limit_pkey PRIMARY KEY (id);


--
-- Name: moe_auth_session moe_auth_session_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.moe_auth_session
    ADD CONSTRAINT moe_auth_session_pkey PRIMARY KEY (id);


--
-- Name: moe_auth_session moe_auth_session_token_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.moe_auth_session
    ADD CONSTRAINT moe_auth_session_token_key UNIQUE (token);


--
-- Name: moe_auth_user moe_auth_user_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.moe_auth_user
    ADD CONSTRAINT moe_auth_user_email_key UNIQUE (email);


--
-- Name: moe_auth_user moe_auth_user_phone_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.moe_auth_user
    ADD CONSTRAINT moe_auth_user_phone_key UNIQUE (phone);


--
-- Name: moe_auth_user moe_auth_user_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.moe_auth_user
    ADD CONSTRAINT moe_auth_user_pkey PRIMARY KEY (id);


--
-- Name: moe_auth_verification moe_auth_verification_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.moe_auth_verification
    ADD CONSTRAINT moe_auth_verification_pkey PRIMARY KEY (id);


--
-- Name: plans plans_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.plans
    ADD CONSTRAINT plans_pkey PRIMARY KEY (id);


--
-- Name: telegram_member_links telegram_member_links_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.telegram_member_links
    ADD CONSTRAINT telegram_member_links_pkey PRIMARY KEY ("telegramId");


--
-- Name: account_audit_targetId_createdAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "account_audit_targetId_createdAt_idx" ON public.account_audit USING btree ("targetId", "createdAt");


--
-- Name: attendance_membershipId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "attendance_membershipId_idx" ON public.attendance USING btree ("membershipId");


--
-- Name: attendance_one_effective_check_in; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX attendance_one_effective_check_in ON public.attendance USING btree ("membershipId", "sessionId") WHERE ("cancelledAt" IS NULL);


--
-- Name: attendance_sessionId_occurredAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "attendance_sessionId_occurredAt_idx" ON public.attendance USING btree ("sessionId", "occurredAt");


--
-- Name: attendance_userId_occurredAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "attendance_userId_occurredAt_idx" ON public.attendance USING btree ("userId", "occurredAt");


--
-- Name: check_in_operations_attendanceId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "check_in_operations_attendanceId_idx" ON public.check_in_operations USING btree ("attendanceId");


--
-- Name: domain_audit_entityType_entityId_createdAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "domain_audit_entityType_entityId_createdAt_idx" ON public.domain_audit USING btree ("entityType", "entityId", "createdAt");


--
-- Name: meetup_sessions_id_planId_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "meetup_sessions_id_planId_key" ON public.meetup_sessions USING btree (id, "planId");


--
-- Name: meetup_sessions_meetupDate_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "meetup_sessions_meetupDate_id_idx" ON public.meetup_sessions USING btree ("meetupDate", id);


--
-- Name: meetup_sessions_planId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "meetup_sessions_planId_idx" ON public.meetup_sessions USING btree ("planId");


--
-- Name: meetup_staff_userId_sessionId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "meetup_staff_userId_sessionId_idx" ON public.meetup_staff USING btree ("userId", "sessionId");


--
-- Name: member_profiles_userId_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "member_profiles_userId_key" ON public.member_profiles USING btree ("userId");


--
-- Name: member_qr_credentialId_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "member_qr_credentialId_key" ON public.member_qr USING btree ("credentialId");


--
-- Name: memberships_id_userId_planId_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "memberships_id_userId_planId_key" ON public.memberships USING btree (id, "userId", "planId");


--
-- Name: memberships_planId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "memberships_planId_idx" ON public.memberships USING btree ("planId");


--
-- Name: memberships_renewedFromId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "memberships_renewedFromId_idx" ON public.memberships USING btree ("renewedFromId");


--
-- Name: memberships_userId_planId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "memberships_userId_planId_idx" ON public.memberships USING btree ("userId", "planId");


--
-- Name: moe_auth_account_userId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "moe_auth_account_userId_idx" ON public.moe_auth_account USING btree ("userId");


--
-- Name: moe_auth_session_userId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "moe_auth_session_userId_idx" ON public.moe_auth_session USING btree ("userId");


--
-- Name: moe_auth_verification_identifier_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX moe_auth_verification_identifier_idx ON public.moe_auth_verification USING btree (identifier);


--
-- Name: telegram_member_links_userId_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "telegram_member_links_userId_key" ON public.telegram_member_links USING btree ("userId");


--
-- Name: attendance attendance_accounting; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER attendance_accounting BEFORE INSERT OR DELETE OR UPDATE ON public.attendance FOR EACH ROW EXECUTE FUNCTION public.moe_attendance_accounting();


--
-- Name: moe_auth_user moe_auth_user_profile; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER moe_auth_user_profile AFTER INSERT ON public.moe_auth_user FOR EACH ROW EXECUTE FUNCTION public.moe_provision_member_profile();


--
-- Name: moe_auth_user moe_auth_user_qr; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER moe_auth_user_qr AFTER INSERT ON public.moe_auth_user FOR EACH ROW EXECUTE FUNCTION public.moe_provision_member_qr();


--
-- Name: moe_auth_session moe_session_epoch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER moe_session_epoch BEFORE INSERT ON public.moe_auth_session FOR EACH ROW EXECUTE FUNCTION public.moe_validate_session_epoch();


--
-- Name: attendance attendance_cancelledById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance
    ADD CONSTRAINT "attendance_cancelledById_fkey" FOREIGN KEY ("cancelledById") REFERENCES public.moe_auth_user(id) ON DELETE RESTRICT;


--
-- Name: attendance attendance_membershipId_userId_planId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance
    ADD CONSTRAINT "attendance_membershipId_userId_planId_fkey" FOREIGN KEY ("membershipId", "userId", "planId") REFERENCES public.memberships(id, "userId", "planId") ON DELETE RESTRICT;


--
-- Name: attendance attendance_recordedById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance
    ADD CONSTRAINT "attendance_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES public.moe_auth_user(id) ON DELETE RESTRICT;


--
-- Name: attendance attendance_sessionId_planId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance
    ADD CONSTRAINT "attendance_sessionId_planId_fkey" FOREIGN KEY ("sessionId", "planId") REFERENCES public.meetup_sessions(id, "planId") ON DELETE RESTRICT;


--
-- Name: attendance attendance_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance
    ADD CONSTRAINT "attendance_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.moe_auth_user(id) ON DELETE RESTRICT;


--
-- Name: check_in_operations check_in_operations_actorId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.check_in_operations
    ADD CONSTRAINT "check_in_operations_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES public.moe_auth_user(id) ON DELETE RESTRICT;


--
-- Name: check_in_operations check_in_operations_attendanceId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.check_in_operations
    ADD CONSTRAINT "check_in_operations_attendanceId_fkey" FOREIGN KEY ("attendanceId") REFERENCES public.attendance(id) ON DELETE RESTRICT;


--
-- Name: meetup_sessions meetup_sessions_planId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.meetup_sessions
    ADD CONSTRAINT "meetup_sessions_planId_fkey" FOREIGN KEY ("planId") REFERENCES public.plans(id) ON DELETE RESTRICT;


--
-- Name: meetup_staff meetup_staff_sessionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.meetup_staff
    ADD CONSTRAINT "meetup_staff_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES public.meetup_sessions(id) ON DELETE RESTRICT;


--
-- Name: meetup_staff meetup_staff_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.meetup_staff
    ADD CONSTRAINT "meetup_staff_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.moe_auth_user(id) ON DELETE RESTRICT;


--
-- Name: member_profiles member_profiles_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member_profiles
    ADD CONSTRAINT "member_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.moe_auth_user(id) ON DELETE CASCADE;


--
-- Name: member_qr member_qr_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member_qr
    ADD CONSTRAINT "member_qr_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.moe_auth_user(id) ON DELETE CASCADE;


--
-- Name: memberships memberships_planId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.memberships
    ADD CONSTRAINT "memberships_planId_fkey" FOREIGN KEY ("planId") REFERENCES public.plans(id) ON DELETE RESTRICT;


--
-- Name: memberships memberships_renewedFromId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.memberships
    ADD CONSTRAINT "memberships_renewedFromId_fkey" FOREIGN KEY ("renewedFromId") REFERENCES public.memberships(id) ON DELETE RESTRICT;


--
-- Name: memberships memberships_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.memberships
    ADD CONSTRAINT "memberships_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.moe_auth_user(id) ON DELETE RESTRICT;


--
-- Name: moe_auth_account moe_auth_account_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.moe_auth_account
    ADD CONSTRAINT "moe_auth_account_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.moe_auth_user(id) ON DELETE CASCADE;


--
-- Name: moe_auth_session moe_auth_session_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.moe_auth_session
    ADD CONSTRAINT "moe_auth_session_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.moe_auth_user(id) ON DELETE CASCADE;


--
-- Name: telegram_member_links telegram_member_links_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.telegram_member_links
    ADD CONSTRAINT "telegram_member_links_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.moe_auth_user(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

\unrestrict HLZHlTJkgZMBOwtttHvPcbg93mU3eSOX4dYxSYSdAAi3ha6A4VmxldWQgvA24mw

