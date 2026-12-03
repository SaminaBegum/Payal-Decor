--
-- PostgreSQL database dump
--

\restrict R9yhWeqsYouRZoN1OrAUAX9hMHJd0OOJtfvrDnZdydHWOfdjfltYvuhTvOAS0OO

-- Dumped from database version 18.7 (3190d2f)
-- Dumped by pg_dump version 18.7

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
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON SCHEMA public IS '';


--
-- Name: CustomerStatus; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."CustomerStatus" AS ENUM (
    'Lead',
    'Active',
    'Inactive'
);


--
-- Name: LeadEnquiryStatus; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."LeadEnquiryStatus" AS ENUM (
    'New',
    'Contacted',
    'Qualified',
    'Converted',
    'Lost'
);


--
-- Name: ProjectStatus; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."ProjectStatus" AS ENUM (
    'InProgress',
    'Pending',
    'Completed'
);


--
-- Name: WorkOrderStatus; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."WorkOrderStatus" AS ENUM (
    'Draft',
    'Approved',
    'InProduction',
    'Completed',
    'Cancelled'
);


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: LeadEnquiry; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."LeadEnquiry" (
    id integer CONSTRAINT "LeadEnquiry_id_not_null1" NOT NULL,
    name character varying(255),
    phone character varying(50),
    email character varying(255),
    source character varying(100),
    status character varying(50) DEFAULT 'New'::character varying,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: lead_enquiries; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lead_enquiries (
    id integer CONSTRAINT "LeadEnquiry_id_not_null" NOT NULL,
    "customerName" text CONSTRAINT "LeadEnquiry_customerName_not_null" NOT NULL,
    "companyName" text DEFAULT ''::text CONSTRAINT "LeadEnquiry_companyName_not_null" NOT NULL,
    phone text CONSTRAINT "LeadEnquiry_phone_not_null" NOT NULL,
    email text DEFAULT ''::text CONSTRAINT "LeadEnquiry_email_not_null" NOT NULL,
    source text DEFAULT 'Direct'::text CONSTRAINT "LeadEnquiry_source_not_null" NOT NULL,
    requirement text CONSTRAINT "LeadEnquiry_requirement_not_null" NOT NULL,
    budget text DEFAULT ''::text CONSTRAINT "LeadEnquiry_budget_not_null" NOT NULL,
    "followUpDate" date,
    priority text DEFAULT 'Medium'::text CONSTRAINT "LeadEnquiry_priority_not_null" NOT NULL,
    status text DEFAULT 'New'::text CONSTRAINT "LeadEnquiry_status_not_null" NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP CONSTRAINT "LeadEnquiry_createdAt_not_null" NOT NULL,
    "updatedAt" timestamp(3) without time zone CONSTRAINT "LeadEnquiry_updatedAt_not_null" NOT NULL,
    "customerId" character varying(255)
);


--
-- Name: LeadEnquiry_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."LeadEnquiry_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: LeadEnquiry_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."LeadEnquiry_id_seq" OWNED BY public.lead_enquiries.id;


--
-- Name: LeadEnquiry_id_seq1; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."LeadEnquiry_id_seq1"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: LeadEnquiry_id_seq1; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."LeadEnquiry_id_seq1" OWNED BY public."LeadEnquiry".id;


--
-- Name: production_jobs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.production_jobs (
    id text CONSTRAINT "ProductionJob_id_not_null" NOT NULL,
    work_order_no text CONSTRAINT "ProductionJob_workOrderNo_not_null" NOT NULL,
    "productName" text CONSTRAINT "ProductionJob_productName_not_null" NOT NULL,
    quantity integer DEFAULT 1 CONSTRAINT "ProductionJob_quantity_not_null" NOT NULL,
    "currentStage" text DEFAULT 'Pending'::text CONSTRAINT "ProductionJob_currentStage_not_null" NOT NULL,
    department text DEFAULT 'Production'::text CONSTRAINT "ProductionJob_department_not_null" NOT NULL,
    deadline timestamp(3) without time zone,
    notes text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP CONSTRAINT "ProductionJob_createdAt_not_null" NOT NULL,
    "updatedAt" timestamp(3) without time zone CONSTRAINT "ProductionJob_updatedAt_not_null" NOT NULL,
    bom_id text,
    product_name character varying(255),
    current_stage character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: ProductionJob; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public."ProductionJob" AS
 SELECT id,
    work_order_no,
    "productName",
    quantity,
    "currentStage",
    department,
    deadline,
    notes,
    "createdAt",
    "updatedAt",
    bom_id AS "bomId"
   FROM public.production_jobs;


--
-- Name: Vendor; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Vendor" (
    id character varying(255) NOT NULL,
    name character varying(255) NOT NULL,
    company character varying(255),
    phone character varying(50),
    email character varying(255),
    category character varying(100),
    city character varying(100),
    status character varying(50) DEFAULT 'Active'::character varying,
    gstin character varying(50),
    address text,
    state character varying(100),
    pincode character varying(20),
    "contactPerson" character varying(255),
    notes text,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: bom_materials; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.bom_materials (
    id text NOT NULL,
    "bomId" text NOT NULL,
    "materialCode" text DEFAULT ''::text NOT NULL,
    "materialName" text NOT NULL,
    "requiredQty" double precision NOT NULL,
    "availableQty" double precision DEFAULT 0 NOT NULL,
    unit text DEFAULT 'Pieces'::text NOT NULL,
    "unitCost" double precision DEFAULT 0 NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: boms; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.boms (
    id text NOT NULL,
    "bomNo" text NOT NULL,
    "bomName" text NOT NULL,
    project text,
    "workOrderNo" text NOT NULL,
    status text DEFAULT 'Draft'::text NOT NULL,
    notes text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: crm; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.crm (
    id text NOT NULL,
    source text DEFAULT 'Meta Ads'::text NOT NULL,
    "businessName" text,
    category text,
    "genderType" text,
    "primaryPhone" text,
    "secondaryEmail" text,
    website text,
    address text,
    locality text,
    "mapsUrl" text,
    "sourceNote" text,
    "sourceUrl" text,
    status text DEFAULT 'New'::text NOT NULL,
    notes text,
    "lastEmailedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    requirements text,
    "leadStatus" character varying(50) DEFAULT 'New'::character varying
);


--
-- Name: customers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.customers (
    id character varying(50) NOT NULL,
    name character varying(255),
    email character varying(255),
    phone character varying(50),
    address text,
    created_at timestamp without time zone DEFAULT now(),
    company text,
    location text,
    status public."CustomerStatus" DEFAULT 'Active'::public."CustomerStatus" NOT NULL,
    projects integer DEFAULT 0 NOT NULL,
    business_value numeric(15,2) DEFAULT 0 NOT NULL,
    gstin text,
    state text,
    pincode text,
    contact_person text,
    notes text,
    updated_at timestamp without time zone DEFAULT now()
);


--
-- Name: dispatches; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.dispatches (
    id text NOT NULL,
    dispatch_no text CONSTRAINT "dispatches_dispatchNo_not_null" NOT NULL,
    work_order_no text,
    sales_order_no text,
    "customerId" text,
    "customerName" text NOT NULL,
    "projectName" text,
    "deliveryAddress" text NOT NULL,
    "vehicleNo" text,
    "driverName" text,
    "driverPhone" text,
    transporter text,
    "challanNo" text,
    "dispatchDate" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "expectedDelivery" timestamp(3) without time zone,
    "deliveredDate" timestamp(3) without time zone,
    "receivedBy" text,
    status text DEFAULT 'Pending'::text NOT NULL,
    notes text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    customer_id character varying(255),
    customer_name character varying(255),
    project_name character varying(255),
    delivery_address text,
    vehicle_no character varying(50),
    driver_name character varying(255),
    driver_phone character varying(50),
    challan_no character varying(255),
    dispatch_date date,
    expected_delivery date,
    delivered_date date,
    received_by character varying(255),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: employee_attendance; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.employee_attendance (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    employee_id uuid NOT NULL,
    attendance_date date DEFAULT CURRENT_DATE NOT NULL,
    check_in_at timestamp with time zone,
    check_out_at timestamp with time zone,
    status character varying(20) DEFAULT 'Present'::character varying NOT NULL,
    notes text,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT employee_attendance_checkout_after_checkin CHECK (((check_out_at IS NULL) OR ((check_in_at IS NOT NULL) AND (check_out_at >= check_in_at)))),
    CONSTRAINT employee_attendance_status_check CHECK (((status)::text = ANY (ARRAY[('Present'::character varying)::text, ('Absent'::character varying)::text, ('Half Day'::character varying)::text, ('Leave'::character varying)::text])))
);


--
-- Name: employee_attendance_audit; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.employee_attendance_audit (
    id bigint NOT NULL,
    attendance_id uuid,
    employee_id uuid NOT NULL,
    action character varying(30) NOT NULL,
    actor_user_id uuid,
    details jsonb,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT employee_attendance_audit_action_check CHECK (((action)::text = ANY (ARRAY[('CHECK_IN'::character varying)::text, ('CHECK_OUT'::character varying)::text, ('ADMIN_UPDATE'::character varying)::text])))
);


--
-- Name: employee_attendance_audit_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.employee_attendance_audit ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.employee_attendance_audit_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: employee_daily_progress; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.employee_daily_progress (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    employee_id uuid NOT NULL,
    progress_date date DEFAULT CURRENT_DATE NOT NULL,
    work_summary text NOT NULL,
    completed_work text,
    pending_work text,
    blockers text,
    hours_worked numeric(5,2),
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT employee_daily_progress_hours_worked_check CHECK (((hours_worked IS NULL) OR ((hours_worked >= (0)::numeric) AND (hours_worked <= (24)::numeric))))
);


--
-- Name: employees; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.employees (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    full_name character varying(150) NOT NULL,
    email character varying(255),
    phone character varying(30),
    designation character varying(100),
    department character varying(100),
    status character varying(20) DEFAULT 'Active'::character varying NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT employees_status_check CHECK (((status)::text = ANY (ARRAY[('Active'::character varying)::text, ('Inactive'::character varying)::text])))
);


--
-- Name: erp_modules; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.erp_modules (
    module_key character varying(80) NOT NULL,
    module_name character varying(120) NOT NULL,
    is_enabled boolean DEFAULT true NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: estimate_documents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.estimate_documents (
    id text NOT NULL,
    "estimateNo" text NOT NULL,
    "estimateDate" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "customerId" text,
    "customerName" text NOT NULL,
    "customerAddress" text,
    "projectName" text,
    "placeOfSupply" text DEFAULT '27-Maharashtra'::text NOT NULL,
    items jsonb NOT NULL,
    "taxRate" double precision DEFAULT 18 NOT NULL,
    "subTotal" double precision DEFAULT 0 NOT NULL,
    "taxAmount" double precision DEFAULT 0 NOT NULL,
    "roundOff" double precision DEFAULT 0 NOT NULL,
    total double precision DEFAULT 0 NOT NULL,
    terms jsonb,
    status text DEFAULT 'Draft'::text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: estimation_boq_lines; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.estimation_boq_lines (
    id character varying(100) NOT NULL,
    "estimationId" character varying(100) NOT NULL,
    "estimationItemId" character varying(100),
    "materialId" character varying(100),
    "lineCategory" character varying(100) NOT NULL,
    description character varying(255) NOT NULL,
    "baseQty" numeric(12,3) DEFAULT 0.000 NOT NULL,
    "wastagePercent" numeric(5,2) DEFAULT 0.00,
    "procurementQty" numeric(12,3) DEFAULT 0.000 NOT NULL,
    unit character varying(50) NOT NULL,
    "unitCost" numeric(12,2) DEFAULT 0.00 NOT NULL,
    "totalCost" numeric(12,2) DEFAULT 0.00 NOT NULL,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: estimation_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.estimation_items (
    id character varying(100) NOT NULL,
    "estimationId" character varying(100) NOT NULL,
    "itemCode" character varying(100),
    "itemName" character varying(255) NOT NULL,
    description text,
    "lengthMm" numeric(10,2) DEFAULT 0.00,
    "widthMm" numeric(10,2) DEFAULT 0.00,
    "heightMm" numeric(10,2) DEFAULT 0.00,
    unit character varying(50) DEFAULT 'Nos'::character varying,
    quantity numeric(10,2) DEFAULT 1.00,
    "unitSqft" numeric(10,2) DEFAULT 0.00,
    "totalSqft" numeric(10,2) DEFAULT 0.00,
    "wastagePercent" numeric(5,2) DEFAULT 8.00,
    "procurementSqft" numeric(10,2) DEFAULT 0.00,
    "edgeBandRft" numeric(10,2) DEFAULT 0.00,
    "sheetsRequired" integer DEFAULT 1,
    edges jsonb DEFAULT '{"e1": true, "e2": true, "e3": true, "e4": false}'::jsonb,
    "materialCost" numeric(12,2) DEFAULT 0.00,
    "hardwareCost" numeric(12,2) DEFAULT 0.00,
    "labourCost" numeric(12,2) DEFAULT 0.00,
    "otherCost" numeric(12,2) DEFAULT 0.00,
    "unitPrimeCost" numeric(12,2) DEFAULT 0.00,
    "totalPrimeCost" numeric(12,2) DEFAULT 0.00,
    "unitSellingPrice" numeric(12,2) DEFAULT 0.00,
    "totalSellingPrice" numeric(14,2) DEFAULT 0.00,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: estimations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.estimations (
    id character varying(100) NOT NULL,
    "estimationNumber" character varying(100) NOT NULL,
    "customerId" character varying(100),
    "leadEnquiryId" character varying(100),
    "siteMeasurementId" character varying(100),
    "customerName" character varying(255),
    "projectName" character varying(255),
    "estimationDate" date DEFAULT CURRENT_DATE,
    "validUntil" date,
    "totalPrimeCost" numeric(14,2) DEFAULT 0.00,
    "pricingMethod" character varying(50) DEFAULT 'markup'::character varying,
    "markupPercent" numeric(5,2) DEFAULT 25.00,
    "marginPercent" numeric(5,2) DEFAULT 20.00,
    "totalSellingPrice" numeric(14,2) DEFAULT 0.00,
    "taxRate" numeric(5,2) DEFAULT 18.00,
    "taxAmount" numeric(14,2) DEFAULT 0.00,
    "grandTotal" numeric(14,2) DEFAULT 0.00,
    status character varying(50) DEFAULT 'Draft'::character varying,
    notes text,
    "placeOfSupply" character varying(100) DEFAULT '27-Maharashtra'::character varying,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: installation_no_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.installation_no_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: installations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.installations (
    id text NOT NULL,
    installation_no text CONSTRAINT "installations_installationNo_not_null" NOT NULL,
    dispatch_no text,
    work_order_no text,
    customer_id text,
    "customerName" text NOT NULL,
    "projectName" text,
    "siteAddress" text NOT NULL,
    "installerName" text,
    "installerPhone" text,
    "scheduledDate" timestamp(3) without time zone,
    "completedDate" timestamp(3) without time zone,
    "signedOffBy" text,
    status text DEFAULT 'Pending'::text NOT NULL,
    notes text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    customer_name character varying(255),
    project_name character varying(255),
    site_address text,
    installer_name character varying(255),
    installer_phone character varying(50),
    scheduled_date date,
    completed_date date,
    signed_off_by character varying(255),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: inventory_products; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.inventory_products (
    id text CONSTRAINT "InventoryProduct_id_not_null" NOT NULL,
    "srNo" text CONSTRAINT "InventoryProduct_srNo_not_null" NOT NULL,
    "itemName" text CONSTRAINT "InventoryProduct_itemName_not_null" NOT NULL,
    dimension text DEFAULT ''::text CONSTRAINT "InventoryProduct_dimension_not_null" NOT NULL,
    price double precision DEFAULT 0 CONSTRAINT "InventoryProduct_price_not_null" NOT NULL,
    category text DEFAULT ''::text CONSTRAINT "InventoryProduct_category_not_null" NOT NULL,
    image text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP CONSTRAINT "InventoryProduct_createdAt_not_null" NOT NULL,
    "updatedAt" timestamp(3) without time zone CONSTRAINT "InventoryProduct_updatedAt_not_null" NOT NULL
);


--
-- Name: invoices; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.invoices (
    id text CONSTRAINT "Invoice_id_not_null" NOT NULL,
    "invoiceNo" text CONSTRAINT "Invoice_invoiceNo_not_null" NOT NULL,
    "invoiceDate" text CONSTRAINT "Invoice_invoiceDate_not_null" NOT NULL,
    "placeOfSupply" text DEFAULT '27-Maharashtra'::text CONSTRAINT "Invoice_placeOfSupply_not_null" NOT NULL,
    "ewayBill" text,
    "customerId" text,
    "billToName" text CONSTRAINT "Invoice_billToName_not_null" NOT NULL,
    "billToAddress" text,
    "billToContact" text,
    "billToGstin" text,
    "billToState" text,
    "shipTo" text,
    "interState" boolean DEFAULT false CONSTRAINT "Invoice_interState_not_null" NOT NULL,
    "invoiceDiscount" double precision DEFAULT 0 CONSTRAINT "Invoice_invoiceDiscount_not_null" NOT NULL,
    freight double precision DEFAULT 0 CONSTRAINT "Invoice_freight_not_null" NOT NULL,
    advance double precision DEFAULT 0 CONSTRAINT "Invoice_advance_not_null" NOT NULL,
    status text DEFAULT 'Draft'::text CONSTRAINT "Invoice_status_not_null" NOT NULL,
    items jsonb CONSTRAINT "Invoice_items_not_null" NOT NULL,
    taxable double precision DEFAULT 0 CONSTRAINT "Invoice_taxable_not_null" NOT NULL,
    "grandTotal" double precision DEFAULT 0 CONSTRAINT "Invoice_grandTotal_not_null" NOT NULL,
    balance double precision DEFAULT 0 CONSTRAINT "Invoice_balance_not_null" NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP CONSTRAINT "Invoice_createdAt_not_null" NOT NULL,
    "updatedAt" timestamp(3) without time zone CONSTRAINT "Invoice_updatedAt_not_null" NOT NULL
);


--
-- Name: materials_master; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.materials_master (
    id character varying(100) NOT NULL,
    code character varying(50) NOT NULL,
    name character varying(255) NOT NULL,
    category character varying(100) NOT NULL,
    unit character varying(50) NOT NULL,
    rate numeric(12,2) DEFAULT 0.00 NOT NULL,
    "defaultWastagePct" numeric(5,2) DEFAULT 5.00 NOT NULL,
    "hsnCode" character varying(50) DEFAULT '9403'::character varying,
    "gstRate" numeric(5,2) DEFAULT 18.00,
    description text,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: operation_tasks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.operation_tasks (
    id text NOT NULL,
    "taskId" text NOT NULL,
    workstream text NOT NULL,
    "taskActivity" text NOT NULL,
    priority text DEFAULT 'Medium'::text NOT NULL,
    "primaryResponsible" text NOT NULL,
    "supportingRole" text,
    "expectedDeliverable" text,
    "targetDate" timestamp(3) without time zone,
    status text DEFAULT 'Pending'::text NOT NULL,
    remarks text,
    others text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    employee text
);


--
-- Name: permission_audit_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.permission_audit_logs (
    id bigint NOT NULL,
    actor_user_id uuid,
    target_user_id uuid,
    target_role character varying(20),
    module_key character varying(80),
    change_type character varying(40) NOT NULL,
    old_values jsonb,
    new_values jsonb,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT permission_audit_logs_target_role_check CHECK (((target_role IS NULL) OR ((target_role)::text = ANY (ARRAY[('Admin'::character varying)::text, ('Manager'::character varying)::text, ('Employee'::character varying)::text]))))
);


--
-- Name: permission_audit_logs_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.permission_audit_logs ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.permission_audit_logs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: products; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.products (
    id character varying(50) NOT NULL,
    name character varying(255) NOT NULL,
    code character varying(100) NOT NULL,
    sku character varying(100) NOT NULL,
    category character varying(100) NOT NULL,
    description text,
    unit character varying(50) DEFAULT 'NOS'::character varying NOT NULL,
    price numeric(12,2) DEFAULT 0.00 NOT NULL,
    cost_price numeric(12,2) DEFAULT 0.00,
    hsn_code character varying(20) DEFAULT '9403'::character varying,
    gst_rate numeric(5,2) DEFAULT 18.00,
    dimensions character varying(100),
    status character varying(50) DEFAULT 'Active'::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: projects; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.projects (
    id text NOT NULL,
    name text NOT NULL,
    customer_id text,
    customer_name text DEFAULT ''::text CONSTRAINT "projects_customerName_not_null" NOT NULL,
    site text,
    project_lead text,
    measured_area text,
    target_date timestamp(3) without time zone,
    progress integer DEFAULT 0 NOT NULL,
    value numeric(15,2) DEFAULT 0 NOT NULL,
    status public."ProjectStatus" DEFAULT 'Pending'::public."ProjectStatus" NOT NULL,
    notes text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: purchase_order_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.purchase_order_items (
    id text NOT NULL,
    purchase_order_id text NOT NULL,
    item_description text NOT NULL,
    material_id character varying,
    category text DEFAULT 'General'::text,
    hsn_code text DEFAULT '9403'::text,
    quantity numeric(10,2) DEFAULT 1 NOT NULL,
    unit text DEFAULT 'Nos'::text,
    unit_rate numeric(12,2) DEFAULT 0 NOT NULL,
    discount_pct numeric(5,2) DEFAULT 0,
    gst_rate numeric(5,2) DEFAULT 18,
    taxable_value numeric(12,2) DEFAULT 0,
    gst_amount numeric(12,2) DEFAULT 0,
    total_amount numeric(12,2) DEFAULT 0,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: purchase_orders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.purchase_orders (
    id text NOT NULL,
    po_no text NOT NULL,
    vendor_id text,
    vendor_name text NOT NULL,
    vendor_company text NOT NULL,
    vendor_phone text DEFAULT ''::text,
    vendor_email text DEFAULT ''::text,
    vendor_gstin text DEFAULT ''::text,
    vendor_address text DEFAULT ''::text,
    order_date date DEFAULT CURRENT_DATE NOT NULL,
    expected_delivery_date date,
    delivery_address text DEFAULT ''::text,
    payment_terms text DEFAULT '30 Days Credit'::text,
    notes text DEFAULT ''::text,
    status text DEFAULT 'Pending'::text,
    subtotal numeric(12,2) DEFAULT 0,
    discount_amount numeric(12,2) DEFAULT 0,
    taxable_amount numeric(12,2) DEFAULT 0,
    cgst_amount numeric(12,2) DEFAULT 0,
    sgst_amount numeric(12,2) DEFAULT 0,
    igst_amount numeric(12,2) DEFAULT 0,
    transport_charges numeric(12,2) DEFAULT 0,
    round_off numeric(12,2) DEFAULT 0,
    grand_total numeric(12,2) DEFAULT 0,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: quotation_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.quotation_items (
    id text NOT NULL,
    "quotationId" text NOT NULL,
    "itemName" text NOT NULL,
    description text,
    quantity numeric(15,3) NOT NULL,
    unit text DEFAULT 'NOS'::text NOT NULL,
    rate numeric(15,2) NOT NULL,
    amount numeric(15,2) NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    hsn text DEFAULT '9403'::text,
    sizes text
);


--
-- Name: quotations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.quotations (
    id text NOT NULL,
    "quotationNo" text NOT NULL,
    "customerId" text,
    "customerName" text NOT NULL,
    "projectName" text NOT NULL,
    "estimateId" text,
    "quotationDate" timestamp(3) without time zone NOT NULL,
    "validUntil" timestamp(3) without time zone,
    status text DEFAULT 'Draft'::text NOT NULL,
    "gstRate" numeric(5,2) DEFAULT 18 NOT NULL,
    notes text,
    subtotal numeric(15,2) DEFAULT 0 NOT NULL,
    "gstAmount" numeric(15,2) DEFAULT 0 NOT NULL,
    "grandTotal" numeric(15,2) DEFAULT 0 NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "customerAddress" text,
    "placeOfSupply" text DEFAULT '27-Maharashtra'::text,
    terms jsonb DEFAULT '[]'::jsonb
);


--
-- Name: role_permissions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.role_permissions (
    id bigint NOT NULL,
    role character varying(20) NOT NULL,
    module_key character varying(80) NOT NULL,
    department character varying(120),
    scope_type character varying(20) DEFAULT 'all'::character varying NOT NULL,
    can_view boolean DEFAULT false NOT NULL,
    can_create boolean DEFAULT false NOT NULL,
    can_edit boolean DEFAULT false NOT NULL,
    can_delete boolean DEFAULT false NOT NULL,
    can_approve boolean DEFAULT false NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT role_permissions_check CHECK (((((scope_type)::text = 'department'::text) AND (department IS NOT NULL)) OR ((scope_type)::text <> 'department'::text))),
    CONSTRAINT role_permissions_role_check CHECK (((role)::text = ANY (ARRAY[('Admin'::character varying)::text, ('Manager'::character varying)::text, ('Employee'::character varying)::text]))),
    CONSTRAINT role_permissions_scope_type_check CHECK (((scope_type)::text = ANY (ARRAY[('all'::character varying)::text, ('department'::character varying)::text, ('assigned'::character varying)::text])))
);


--
-- Name: role_permissions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.role_permissions ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.role_permissions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: sales_orders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sales_orders (
    id text NOT NULL,
    "orderNo" text NOT NULL,
    "customerId" text,
    "customerName" text NOT NULL,
    "projectName" text NOT NULL,
    "quotationId" text,
    "orderDate" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "deliveryDate" timestamp(3) without time zone,
    status text DEFAULT 'Approved'::text NOT NULL,
    progress integer DEFAULT 10 NOT NULL,
    "totalAmount" numeric(15,2) DEFAULT 0 NOT NULL,
    items jsonb NOT NULL,
    notes text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: site_measurements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.site_measurements (
    id text CONSTRAINT "SiteMeasurement_id_not_null" NOT NULL,
    "visitId" text CONSTRAINT "SiteMeasurement_visitId_not_null" NOT NULL,
    "customerName" text CONSTRAINT "SiteMeasurement_customerName_not_null" NOT NULL,
    "leadId" text,
    "projectName" text,
    "siteAddress" text CONSTRAINT "SiteMeasurement_siteAddress_not_null" NOT NULL,
    "visitDate" timestamp(3) without time zone CONSTRAINT "SiteMeasurement_visitDate_not_null" NOT NULL,
    "assignedTo" text,
    "roomType" text CONSTRAINT "SiteMeasurement_roomType_not_null" NOT NULL,
    "furnitureType" text,
    "lengthMm" double precision,
    "widthMm" double precision,
    "heightMm" double precision,
    unit text DEFAULT 'mm'::text CONSTRAINT "SiteMeasurement_unit_not_null" NOT NULL,
    "customerNotes" text,
    remarks text,
    status text DEFAULT 'Scheduled'::text CONSTRAINT "SiteMeasurement_status_not_null" NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP CONSTRAINT "SiteMeasurement_createdAt_not_null" NOT NULL,
    "updatedAt" timestamp(3) without time zone CONSTRAINT "SiteMeasurement_updatedAt_not_null" NOT NULL,
    "customerId" text,
    "leadEnquiryId" integer
);


--
-- Name: user_permissions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_permissions (
    id bigint NOT NULL,
    user_id uuid NOT NULL,
    module_key character varying(80) NOT NULL,
    can_view boolean,
    can_create boolean,
    can_edit boolean,
    can_delete boolean,
    can_approve boolean,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: user_permissions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.user_permissions ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.user_permissions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    full_name character varying(150) NOT NULL,
    email character varying(255) NOT NULL,
    password_hash text NOT NULL,
    role character varying(30) DEFAULT 'Employee'::character varying NOT NULL,
    department character varying(100),
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    must_change_password boolean DEFAULT false NOT NULL,
    CONSTRAINT users_role_check CHECK (((role)::text = ANY (ARRAY[('Admin'::character varying)::text, ('Manager'::character varying)::text, ('Employee'::character varying)::text])))
);


--
-- Name: vendor_categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.vendor_categories (
    id integer NOT NULL,
    name text NOT NULL,
    description text,
    "createdAt" timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: vendor_categories_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.vendor_categories_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: vendor_categories_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.vendor_categories_id_seq OWNED BY public.vendor_categories.id;


--
-- Name: work_orders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.work_orders (
    id text CONSTRAINT "WorkOrder_id_not_null" NOT NULL,
    "workOrderNo" text CONSTRAINT "WorkOrder_workOrderNo_not_null" NOT NULL,
    sales_order_id text,
    "customerId" text,
    customer_name text CONSTRAINT "WorkOrder_customerName_not_null" NOT NULL,
    "projectName" text CONSTRAINT "WorkOrder_projectName_not_null" NOT NULL,
    "productWork" text CONSTRAINT "WorkOrder_productWork_not_null" NOT NULL,
    quantity double precision CONSTRAINT "WorkOrder_quantity_not_null" NOT NULL,
    unit text DEFAULT 'Nos'::text CONSTRAINT "WorkOrder_unit_not_null" NOT NULL,
    "dueDate" timestamp(3) without time zone,
    "assignedTeam" text,
    priority text DEFAULT 'Medium'::text CONSTRAINT "WorkOrder_priority_not_null" NOT NULL,
    status text DEFAULT 'Draft'::text CONSTRAINT "WorkOrder_status_not_null" NOT NULL,
    notes text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP CONSTRAINT "WorkOrder_createdAt_not_null" NOT NULL,
    "updatedAt" timestamp(3) without time zone CONSTRAINT "WorkOrder_updatedAt_not_null" NOT NULL,
    work_order_no character varying(255),
    sales_order_no character varying(255),
    project_name character varying(255),
    start_date date,
    due_date date,
    items jsonb,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: LeadEnquiry id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."LeadEnquiry" ALTER COLUMN id SET DEFAULT nextval('public."LeadEnquiry_id_seq1"'::regclass);


--
-- Name: lead_enquiries id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lead_enquiries ALTER COLUMN id SET DEFAULT nextval('public."LeadEnquiry_id_seq"'::regclass);


--
-- Name: vendor_categories id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vendor_categories ALTER COLUMN id SET DEFAULT nextval('public.vendor_categories_id_seq'::regclass);


--
-- Name: inventory_products InventoryProduct_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_products
    ADD CONSTRAINT "InventoryProduct_pkey" PRIMARY KEY (id);


--
-- Name: invoices Invoice_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT "Invoice_pkey" PRIMARY KEY (id);


--
-- Name: lead_enquiries LeadEnquiry_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lead_enquiries
    ADD CONSTRAINT "LeadEnquiry_pkey" PRIMARY KEY (id);


--
-- Name: LeadEnquiry LeadEnquiry_pkey1; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."LeadEnquiry"
    ADD CONSTRAINT "LeadEnquiry_pkey1" PRIMARY KEY (id);


--
-- Name: production_jobs ProductionJob_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.production_jobs
    ADD CONSTRAINT "ProductionJob_pkey" PRIMARY KEY (id);


--
-- Name: site_measurements SiteMeasurement_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.site_measurements
    ADD CONSTRAINT "SiteMeasurement_pkey" PRIMARY KEY (id);


--
-- Name: Vendor Vendor_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Vendor"
    ADD CONSTRAINT "Vendor_pkey" PRIMARY KEY (id);


--
-- Name: work_orders WorkOrder_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.work_orders
    ADD CONSTRAINT "WorkOrder_pkey" PRIMARY KEY (id);


--
-- Name: bom_materials bom_materials_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bom_materials
    ADD CONSTRAINT bom_materials_pkey PRIMARY KEY (id);


--
-- Name: boms boms_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.boms
    ADD CONSTRAINT boms_pkey PRIMARY KEY (id);


--
-- Name: crm crm_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.crm
    ADD CONSTRAINT crm_pkey PRIMARY KEY (id);


--
-- Name: customers customers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.customers
    ADD CONSTRAINT customers_pkey PRIMARY KEY (id);


--
-- Name: dispatches dispatches_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.dispatches
    ADD CONSTRAINT dispatches_pkey PRIMARY KEY (id);


--
-- Name: employee_attendance_audit employee_attendance_audit_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_attendance_audit
    ADD CONSTRAINT employee_attendance_audit_pkey PRIMARY KEY (id);


--
-- Name: employee_attendance employee_attendance_one_per_day; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_attendance
    ADD CONSTRAINT employee_attendance_one_per_day UNIQUE (employee_id, attendance_date);


--
-- Name: employee_attendance employee_attendance_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_attendance
    ADD CONSTRAINT employee_attendance_pkey PRIMARY KEY (id);


--
-- Name: employee_daily_progress employee_daily_progress_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_daily_progress
    ADD CONSTRAINT employee_daily_progress_pkey PRIMARY KEY (id);


--
-- Name: employees employees_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employees
    ADD CONSTRAINT employees_pkey PRIMARY KEY (id);


--
-- Name: employees employees_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employees
    ADD CONSTRAINT employees_user_id_key UNIQUE (user_id);


--
-- Name: erp_modules erp_modules_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.erp_modules
    ADD CONSTRAINT erp_modules_pkey PRIMARY KEY (module_key);


--
-- Name: estimate_documents estimate_documents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.estimate_documents
    ADD CONSTRAINT estimate_documents_pkey PRIMARY KEY (id);


--
-- Name: estimation_boq_lines estimation_boq_lines_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.estimation_boq_lines
    ADD CONSTRAINT estimation_boq_lines_pkey PRIMARY KEY (id);


--
-- Name: estimation_items estimation_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.estimation_items
    ADD CONSTRAINT estimation_items_pkey PRIMARY KEY (id);


--
-- Name: estimations estimations_estimationNumber_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.estimations
    ADD CONSTRAINT "estimations_estimationNumber_key" UNIQUE ("estimationNumber");


--
-- Name: estimations estimations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.estimations
    ADD CONSTRAINT estimations_pkey PRIMARY KEY (id);


--
-- Name: installations installations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.installations
    ADD CONSTRAINT installations_pkey PRIMARY KEY (id);


--
-- Name: materials_master materials_master_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.materials_master
    ADD CONSTRAINT materials_master_code_key UNIQUE (code);


--
-- Name: materials_master materials_master_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.materials_master
    ADD CONSTRAINT materials_master_pkey PRIMARY KEY (id);


--
-- Name: operation_tasks operation_tasks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.operation_tasks
    ADD CONSTRAINT operation_tasks_pkey PRIMARY KEY (id);


--
-- Name: permission_audit_logs permission_audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permission_audit_logs
    ADD CONSTRAINT permission_audit_logs_pkey PRIMARY KEY (id);


--
-- Name: products products_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_code_key UNIQUE (code);


--
-- Name: products products_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_pkey PRIMARY KEY (id);


--
-- Name: products products_sku_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_sku_key UNIQUE (sku);


--
-- Name: projects projects_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.projects
    ADD CONSTRAINT projects_pkey PRIMARY KEY (id);


--
-- Name: purchase_order_items purchase_order_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchase_order_items
    ADD CONSTRAINT purchase_order_items_pkey PRIMARY KEY (id);


--
-- Name: purchase_orders purchase_orders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchase_orders
    ADD CONSTRAINT purchase_orders_pkey PRIMARY KEY (id);


--
-- Name: purchase_orders purchase_orders_po_no_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchase_orders
    ADD CONSTRAINT purchase_orders_po_no_key UNIQUE (po_no);


--
-- Name: quotation_items quotation_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quotation_items
    ADD CONSTRAINT quotation_items_pkey PRIMARY KEY (id);


--
-- Name: quotations quotations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quotations
    ADD CONSTRAINT quotations_pkey PRIMARY KEY (id);


--
-- Name: role_permissions role_permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT role_permissions_pkey PRIMARY KEY (id);


--
-- Name: sales_orders sales_orders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sales_orders
    ADD CONSTRAINT sales_orders_pkey PRIMARY KEY (id);


--
-- Name: user_permissions user_permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_permissions
    ADD CONSTRAINT user_permissions_pkey PRIMARY KEY (id);


--
-- Name: user_permissions user_permissions_user_id_module_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_permissions
    ADD CONSTRAINT user_permissions_user_id_module_key_key UNIQUE (user_id, module_key);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: vendor_categories vendor_categories_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vendor_categories
    ADD CONSTRAINT vendor_categories_name_key UNIQUE (name);


--
-- Name: vendor_categories vendor_categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vendor_categories
    ADD CONSTRAINT vendor_categories_pkey PRIMARY KEY (id);


--
-- Name: InventoryProduct_srNo_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "InventoryProduct_srNo_key" ON public.inventory_products USING btree ("srNo");


--
-- Name: Invoice_invoiceNo_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "Invoice_invoiceNo_key" ON public.invoices USING btree ("invoiceNo");


--
-- Name: LeadEnquiry_customerId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "LeadEnquiry_customerId_idx" ON public.lead_enquiries USING btree ("customerId");


--
-- Name: LeadEnquiry_customerName_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "LeadEnquiry_customerName_idx" ON public.lead_enquiries USING btree ("customerName");


--
-- Name: LeadEnquiry_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "LeadEnquiry_status_idx" ON public.lead_enquiries USING btree (status);


--
-- Name: ProductionJob_bomId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "ProductionJob_bomId_idx" ON public.production_jobs USING btree (bom_id);


--
-- Name: ProductionJob_currentStage_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "ProductionJob_currentStage_idx" ON public.production_jobs USING btree ("currentStage");


--
-- Name: ProductionJob_deadline_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "ProductionJob_deadline_idx" ON public.production_jobs USING btree (deadline);


--
-- Name: ProductionJob_workOrderNo_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "ProductionJob_workOrderNo_idx" ON public.production_jobs USING btree (work_order_no);


--
-- Name: SiteMeasurement_customerId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "SiteMeasurement_customerId_idx" ON public.site_measurements USING btree ("customerId");


--
-- Name: SiteMeasurement_customerName_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "SiteMeasurement_customerName_idx" ON public.site_measurements USING btree ("customerName");


--
-- Name: SiteMeasurement_leadEnquiryId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "SiteMeasurement_leadEnquiryId_idx" ON public.site_measurements USING btree ("leadEnquiryId");


--
-- Name: SiteMeasurement_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "SiteMeasurement_status_idx" ON public.site_measurements USING btree (status);


--
-- Name: SiteMeasurement_visitDate_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "SiteMeasurement_visitDate_idx" ON public.site_measurements USING btree ("visitDate");


--
-- Name: SiteMeasurement_visitId_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "SiteMeasurement_visitId_key" ON public.site_measurements USING btree ("visitId");


--
-- Name: WorkOrder_workOrderNo_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "WorkOrder_workOrderNo_key" ON public.work_orders USING btree ("workOrderNo");


--
-- Name: bom_materials_bomId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "bom_materials_bomId_idx" ON public.bom_materials USING btree ("bomId");


--
-- Name: bom_materials_materialCode_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "bom_materials_materialCode_idx" ON public.bom_materials USING btree ("materialCode");


--
-- Name: boms_bomNo_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "boms_bomNo_key" ON public.boms USING btree ("bomNo");


--
-- Name: boms_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX boms_status_idx ON public.boms USING btree (status);


--
-- Name: boms_workOrderNo_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "boms_workOrderNo_idx" ON public.boms USING btree ("workOrderNo");


--
-- Name: crm_locality_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX crm_locality_idx ON public.crm USING btree (locality);


--
-- Name: crm_primaryPhone_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "crm_primaryPhone_idx" ON public.crm USING btree ("primaryPhone");


--
-- Name: crm_source_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX crm_source_idx ON public.crm USING btree (source);


--
-- Name: crm_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX crm_status_idx ON public.crm USING btree (status);


--
-- Name: dispatches_customerId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "dispatches_customerId_idx" ON public.dispatches USING btree ("customerId");


--
-- Name: dispatches_dispatchNo_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "dispatches_dispatchNo_key" ON public.dispatches USING btree (dispatch_no);


--
-- Name: dispatches_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX dispatches_status_idx ON public.dispatches USING btree (status);


--
-- Name: dispatches_workOrderNo_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "dispatches_workOrderNo_idx" ON public.dispatches USING btree (work_order_no);


--
-- Name: employees_email_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX employees_email_unique ON public.employees USING btree (lower((email)::text)) WHERE ((email IS NOT NULL) AND ((email)::text <> ''::text));


--
-- Name: estimate_documents_customerId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "estimate_documents_customerId_idx" ON public.estimate_documents USING btree ("customerId");


--
-- Name: estimate_documents_estimateDate_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "estimate_documents_estimateDate_idx" ON public.estimate_documents USING btree ("estimateDate");


--
-- Name: estimate_documents_estimateNo_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "estimate_documents_estimateNo_key" ON public.estimate_documents USING btree ("estimateNo");


--
-- Name: idx_employee_attendance_audit_employee; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_employee_attendance_audit_employee ON public.employee_attendance_audit USING btree (employee_id, created_at DESC);


--
-- Name: idx_employee_attendance_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_employee_attendance_date ON public.employee_attendance USING btree (attendance_date);


--
-- Name: idx_employee_attendance_employee_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_employee_attendance_employee_date ON public.employee_attendance USING btree (employee_id, attendance_date DESC);


--
-- Name: idx_employee_daily_progress_employee_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_employee_daily_progress_employee_date ON public.employee_daily_progress USING btree (employee_id, progress_date DESC);


--
-- Name: idx_po_items_order_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_po_items_order_id ON public.purchase_order_items USING btree (purchase_order_id);


--
-- Name: idx_products_category; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_category ON public.products USING btree (category);


--
-- Name: idx_products_code; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_code ON public.products USING btree (code);


--
-- Name: idx_products_sku; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_sku ON public.products USING btree (sku);


--
-- Name: idx_products_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_status ON public.products USING btree (status);


--
-- Name: idx_purchase_orders_po_no; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_purchase_orders_po_no ON public.purchase_orders USING btree (po_no);


--
-- Name: idx_purchase_orders_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_purchase_orders_status ON public.purchase_orders USING btree (status);


--
-- Name: idx_purchase_orders_vendor; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_purchase_orders_vendor ON public.purchase_orders USING btree (vendor_company);


--
-- Name: installations_customerId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "installations_customerId_idx" ON public.installations USING btree (customer_id);


--
-- Name: installations_dispatchNo_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "installations_dispatchNo_idx" ON public.installations USING btree (dispatch_no);


--
-- Name: installations_installationNo_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "installations_installationNo_key" ON public.installations USING btree (installation_no);


--
-- Name: installations_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX installations_status_idx ON public.installations USING btree (status);


--
-- Name: operation_tasks_priority_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX operation_tasks_priority_idx ON public.operation_tasks USING btree (priority);


--
-- Name: operation_tasks_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX operation_tasks_status_idx ON public.operation_tasks USING btree (status);


--
-- Name: operation_tasks_taskId_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "operation_tasks_taskId_key" ON public.operation_tasks USING btree ("taskId");


--
-- Name: operation_tasks_workstream_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX operation_tasks_workstream_idx ON public.operation_tasks USING btree (workstream);


--
-- Name: projects_customerId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "projects_customerId_idx" ON public.projects USING btree (customer_id);


--
-- Name: projects_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX projects_status_idx ON public.projects USING btree (status);


--
-- Name: quotation_items_quotationId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "quotation_items_quotationId_idx" ON public.quotation_items USING btree ("quotationId");


--
-- Name: quotations_customerId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "quotations_customerId_idx" ON public.quotations USING btree ("customerId");


--
-- Name: quotations_estimateId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "quotations_estimateId_idx" ON public.quotations USING btree ("estimateId");


--
-- Name: quotations_quotationNo_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "quotations_quotationNo_key" ON public.quotations USING btree ("quotationNo");


--
-- Name: quotations_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX quotations_status_idx ON public.quotations USING btree (status);


--
-- Name: role_permissions_unique_scope; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX role_permissions_unique_scope ON public.role_permissions USING btree (role, module_key, COALESCE(department, ''::character varying), scope_type);


--
-- Name: sales_orders_customerId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "sales_orders_customerId_idx" ON public.sales_orders USING btree ("customerId");


--
-- Name: sales_orders_orderNo_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "sales_orders_orderNo_key" ON public.sales_orders USING btree ("orderNo");


--
-- Name: sales_orders_quotationId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "sales_orders_quotationId_idx" ON public.sales_orders USING btree ("quotationId");


--
-- Name: sales_orders_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX sales_orders_status_idx ON public.sales_orders USING btree (status);


--
-- Name: users_email_unique_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX users_email_unique_idx ON public.users USING btree (lower((email)::text));


--
-- Name: production_jobs ProductionJob_bomId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.production_jobs
    ADD CONSTRAINT "ProductionJob_bomId_fkey" FOREIGN KEY (bom_id) REFERENCES public.boms(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: site_measurements SiteMeasurement_leadEnquiryId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.site_measurements
    ADD CONSTRAINT "SiteMeasurement_leadEnquiryId_fkey" FOREIGN KEY ("leadEnquiryId") REFERENCES public.lead_enquiries(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: bom_materials bom_materials_bomId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bom_materials
    ADD CONSTRAINT "bom_materials_bomId_fkey" FOREIGN KEY ("bomId") REFERENCES public.boms(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: employee_attendance_audit employee_attendance_audit_actor_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_attendance_audit
    ADD CONSTRAINT employee_attendance_audit_actor_user_id_fkey FOREIGN KEY (actor_user_id) REFERENCES public.users(id);


--
-- Name: employee_attendance_audit employee_attendance_audit_attendance_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_attendance_audit
    ADD CONSTRAINT employee_attendance_audit_attendance_id_fkey FOREIGN KEY (attendance_id) REFERENCES public.employee_attendance(id);


--
-- Name: employee_attendance_audit employee_attendance_audit_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_attendance_audit
    ADD CONSTRAINT employee_attendance_audit_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id);


--
-- Name: employee_attendance employee_attendance_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_attendance
    ADD CONSTRAINT employee_attendance_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id);


--
-- Name: employee_daily_progress employee_daily_progress_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_daily_progress
    ADD CONSTRAINT employee_daily_progress_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id);


--
-- Name: employees employees_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employees
    ADD CONSTRAINT employees_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: estimation_boq_lines estimation_boq_lines_estimationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.estimation_boq_lines
    ADD CONSTRAINT "estimation_boq_lines_estimationId_fkey" FOREIGN KEY ("estimationId") REFERENCES public.estimations(id) ON DELETE CASCADE;


--
-- Name: estimation_boq_lines estimation_boq_lines_estimationItemId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.estimation_boq_lines
    ADD CONSTRAINT "estimation_boq_lines_estimationItemId_fkey" FOREIGN KEY ("estimationItemId") REFERENCES public.estimation_items(id) ON DELETE CASCADE;


--
-- Name: estimation_boq_lines estimation_boq_lines_materialId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.estimation_boq_lines
    ADD CONSTRAINT "estimation_boq_lines_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES public.materials_master(id) ON DELETE SET NULL;


--
-- Name: estimation_items estimation_items_estimationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.estimation_items
    ADD CONSTRAINT "estimation_items_estimationId_fkey" FOREIGN KEY ("estimationId") REFERENCES public.estimations(id) ON DELETE CASCADE;


--
-- Name: permission_audit_logs permission_audit_logs_actor_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permission_audit_logs
    ADD CONSTRAINT permission_audit_logs_actor_user_id_fkey FOREIGN KEY (actor_user_id) REFERENCES public.users(id);


--
-- Name: permission_audit_logs permission_audit_logs_module_key_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permission_audit_logs
    ADD CONSTRAINT permission_audit_logs_module_key_fkey FOREIGN KEY (module_key) REFERENCES public.erp_modules(module_key);


--
-- Name: permission_audit_logs permission_audit_logs_target_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permission_audit_logs
    ADD CONSTRAINT permission_audit_logs_target_user_id_fkey FOREIGN KEY (target_user_id) REFERENCES public.users(id);


--
-- Name: purchase_order_items purchase_order_items_purchase_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchase_order_items
    ADD CONSTRAINT purchase_order_items_purchase_order_id_fkey FOREIGN KEY (purchase_order_id) REFERENCES public.purchase_orders(id) ON DELETE CASCADE;


--
-- Name: quotation_items quotation_items_quotationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quotation_items
    ADD CONSTRAINT "quotation_items_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES public.quotations(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: role_permissions role_permissions_module_key_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT role_permissions_module_key_fkey FOREIGN KEY (module_key) REFERENCES public.erp_modules(module_key);


--
-- Name: user_permissions user_permissions_module_key_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_permissions
    ADD CONSTRAINT user_permissions_module_key_fkey FOREIGN KEY (module_key) REFERENCES public.erp_modules(module_key);


--
-- Name: user_permissions user_permissions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_permissions
    ADD CONSTRAINT user_permissions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- PostgreSQL database dump complete
--

\unrestrict R9yhWeqsYouRZoN1OrAUAX9hMHJd0OOJtfvrDnZdydHWOfdjfltYvuhTvOAS0OO


--
-- Name: system_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS public.system_settings (
    key character varying(80) PRIMARY KEY,
    value jsonb NOT NULL DEFAULT '{}'::jsonb,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

--
-- Name: audit_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS public.audit_logs (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    action character varying(120) NOT NULL,
    details text,
    actor character varying(255),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);
