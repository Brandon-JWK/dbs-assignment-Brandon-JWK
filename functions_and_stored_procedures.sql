--
-- PostgreSQL database dump
--

-- Dumped from database version 17.5
-- Dumped by pg_dump version 17.5

-- Started on 2025-07-03 22:35:51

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
-- TOC entry 247 (class 1255 OID 16571)
-- Name: create_comment(integer, integer, text, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.create_comment(p_member_id integer, p_review_id integer, p_comment_text text, p_parent_comment_id integer DEFAULT NULL::integer) RETURNS text
    LANGUAGE plpgsql
    AS $$
BEGIN
    -- Optional: Check if the parent comment exists (if provided)
    IF p_parent_comment_id IS NOT NULL THEN
        IF NOT EXISTS (
            SELECT 1 FROM comment WHERE id = p_parent_comment_id
        ) THEN
            RETURN 'Parent comment does not exist.';
        END IF;
    END IF;

    -- Insert the comment
    INSERT INTO comment (
        member_id,
        review_id,
        comment_text,
        parent_comment_id,
        created_at
    )
    VALUES (
        p_member_id,
        p_review_id,
        p_comment_text,
        p_parent_comment_id,
        CURRENT_TIMESTAMP
    );

    RETURN 'Comment created successfully.';
END;
$$;


--
-- TOC entry 231 (class 1255 OID 16519)
-- Name: create_review(integer, integer, integer, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.create_review(p_member_id integer, p_product_id integer, p_rating integer, p_review_text text) RETURNS text
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_exists BOOLEAN;
BEGIN
    -- Check if the member has a COMPLETED order for the product
    SELECT EXISTS (
        SELECT 1
        FROM sale_order so
        JOIN sale_order_item soi ON so.id = soi.sale_order_id
        WHERE so.member_id = p_member_id
          AND soi.product_id = p_product_id
          AND so.status = 'COMPLETED'
    ) INTO v_exists;

    IF NOT v_exists THEN
        RETURN 'You can only review products you have completed orders for.';
    END IF;

    -- Check if review already exists
    SELECT EXISTS (
        SELECT 1 FROM review
        WHERE member_id = p_member_id AND product_id = p_product_id
    ) INTO v_exists;

    IF v_exists THEN
        RETURN 'You have already reviewed this product.';
    END IF;

    -- Insert the review
    INSERT INTO review (member_id, product_id, rating, review_text)
    VALUES (p_member_id, p_product_id, p_rating, p_review_text);

    RETURN 'Review created successfully.';
END;
$$;


--
-- TOC entry 248 (class 1255 OID 16573)
-- Name: delete_comment(integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.delete_comment(p_member_id integer, p_comment_id integer) RETURNS text
    LANGUAGE plpgsql
    AS $$
BEGIN
    -- Check if the comment exists and belongs to the user
    IF NOT EXISTS (
        SELECT 1 FROM comment WHERE id = p_comment_id AND member_id = p_member_id
    ) THEN
        RETURN 'Comment not found or access denied.';
    END IF;

    -- Recursive delete of child comments
    WITH RECURSIVE sub_comments AS (
        SELECT id FROM comment WHERE id = p_comment_id
        UNION ALL
        SELECT c.id
        FROM comment c
        INNER JOIN sub_comments sc ON c.parent_comment_id = sc.id
    )
    DELETE FROM comment WHERE id IN (SELECT id FROM sub_comments);

    RETURN 'Comment deleted successfully.';
END;
$$;


--
-- TOC entry 234 (class 1255 OID 16522)
-- Name: delete_review(integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.delete_review(p_member_id integer, p_review_id integer) RETURNS text
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_exists BOOLEAN;
BEGIN
    -- Check if review belongs to the member
    SELECT EXISTS (
        SELECT 1 FROM review
        WHERE id = p_review_id AND member_id = p_member_id
    ) INTO v_exists;

    IF NOT v_exists THEN
        RETURN 'You can only delete your own reviews.';
    END IF;

    -- Delete review
    DELETE FROM review WHERE id = p_review_id;

    RETURN 'Review deleted successfully.';
END;
$$;


--
-- TOC entry 251 (class 1255 OID 16585)
-- Name: get_age_group_spending(text, numeric, numeric); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_age_group_spending(gender_param text, min_total_spending numeric, min_member_spending numeric) RETURNS TABLE(age_group text, total_spending numeric, member_count integer)
    LANGUAGE plpgsql
    AS $$
BEGIN
    RETURN QUERY
    SELECT 
        grouped.computed_age_group AS age_group,
        SUM(grouped.member_spent) AS total_spending,
        COUNT(*)::INT AS member_count
    FROM (
        SELECT 
            m.id AS member_id,
            CASE
                WHEN EXTRACT(YEAR FROM AGE(CURRENT_DATE, m.dob)) BETWEEN 0 AND 18 THEN '0-18'
                WHEN EXTRACT(YEAR FROM AGE(CURRENT_DATE, m.dob)) BETWEEN 19 AND 25 THEN '19-25'
                WHEN EXTRACT(YEAR FROM AGE(CURRENT_DATE, m.dob)) BETWEEN 26 AND 35 THEN '26-35'
                WHEN EXTRACT(YEAR FROM AGE(CURRENT_DATE, m.dob)) BETWEEN 36 AND 45 THEN '36-45'
                WHEN EXTRACT(YEAR FROM AGE(CURRENT_DATE, m.dob)) BETWEEN 46 AND 60 THEN '46-60'
                ELSE '60+'
            END AS computed_age_group,
            SUM(soi.quantity * p.unit_price) AS member_spent
        FROM member m
        JOIN sale_order so ON m.id = so.member_id
        JOIN sale_order_item soi ON soi.sale_order_id = so.id
        JOIN product p ON p.id = soi.product_id
        WHERE so.status = 'COMPLETED'
          AND (gender_param IS NULL OR m.gender = gender_param)
        GROUP BY m.id, m.dob
        HAVING SUM(soi.quantity * p.unit_price) >= min_member_spending
    ) AS grouped
    GROUP BY grouped.computed_age_group
    HAVING SUM(grouped.member_spent) >= min_total_spending;
END;
$$;


--
-- TOC entry 250 (class 1255 OID 16587)
-- Name: get_average_order_value_per_member(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_average_order_value_per_member() RETURNS TABLE(member_id integer, username text, total_orders integer, total_spent numeric, average_order_value numeric)
    LANGUAGE plpgsql
    AS $$
BEGIN
    RETURN QUERY
    SELECT 
        m.id AS member_id,
        m.username::TEXT,
        COUNT(DISTINCT so.id)::INT AS total_orders,
        SUM(soi.quantity * p.unit_price) AS total_spent,
        (SUM(soi.quantity * p.unit_price) / COUNT(DISTINCT so.id)) AS average_order_value
    FROM member m
    JOIN sale_order so ON so.member_id = m.id
    JOIN sale_order_item soi ON soi.sale_order_id = so.id
    JOIN product p ON p.id = soi.product_id
    WHERE so.status = 'COMPLETED'
    GROUP BY m.id, m.username;
END;
$$;


--
-- TOC entry 249 (class 1255 OID 16577)
-- Name: get_comments(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_comments(p_review_id integer) RETURNS TABLE(id integer, member_id integer, username character varying, comment_text text, parent_comment_id integer, created_at timestamp without time zone)
    LANGUAGE plpgsql
    AS $$
BEGIN
    RETURN QUERY
    SELECT 
        c.id,
        c.member_id,
        m.username,
        c.comment_text,
        c.parent_comment_id,
        c.created_at
    FROM comment c
    JOIN member m ON c.member_id = m.id
    WHERE c.review_id = p_review_id
    ORDER BY 
        COALESCE(c.parent_comment_id, c.id),
        c.created_at;
END;
$$;


--
-- TOC entry 232 (class 1255 OID 16520)
-- Name: get_reviews(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_reviews(p_member_id integer) RETURNS TABLE(review_id integer, product_name character varying, rating integer, review_text text, last_updated timestamp without time zone)
    LANGUAGE plpgsql
    AS $$
BEGIN
    RETURN QUERY
    SELECT
        r.id,
        p.name,
        r.rating,
        r.review_text,
        r.last_updated
    FROM review r
    JOIN product p ON r.product_id = p.id
    WHERE r.member_id = p_member_id;
END;
$$;


--
-- TOC entry 246 (class 1255 OID 16574)
-- Name: get_reviews_by_product(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_reviews_by_product(p_product_id integer) RETURNS TABLE(review_id integer, product_id integer, member_id integer, username text, rating integer, review_text text, last_updated timestamp without time zone)
    LANGUAGE plpgsql
    AS $$
BEGIN
    RETURN QUERY
    SELECT
        r.id AS review_id,
        r.product_id,
        r.member_id,
        m.username::TEXT,  -- CAST FIX HERE
        r.rating,
        r.review_text,
        r.last_updated
    FROM review r
    JOIN member m ON r.member_id = m.id
    WHERE r.product_id = p_product_id
    ORDER BY r.last_updated DESC;
END;
$$;


--
-- TOC entry 253 (class 1255 OID 16594)
-- Name: get_sale_order_summary(text, text, text, date, date, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_sale_order_summary(gender_param text, product_type_param text, age_group_param text, start_date date, end_date date, sort_by text) RETURNS TABLE(member_id integer, username text, age_group text, gender text, product_type text, total_orders integer, total_quantity integer, total_spent numeric)
    LANGUAGE plpgsql
    AS $$
BEGIN
    RETURN QUERY
    SELECT 
        m.id AS member_id,
        m.username::TEXT,
        CASE
            WHEN EXTRACT(YEAR FROM AGE(CURRENT_DATE, m.dob)) BETWEEN 19 AND 25 THEN '19-25'
            WHEN EXTRACT(YEAR FROM AGE(CURRENT_DATE, m.dob)) BETWEEN 26 AND 35 THEN '26-35'
            WHEN EXTRACT(YEAR FROM AGE(CURRENT_DATE, m.dob)) BETWEEN 36 AND 45 THEN '36-45'
            WHEN EXTRACT(YEAR FROM AGE(CURRENT_DATE, m.dob)) BETWEEN 46 AND 60 THEN '46-60'
        END AS age_group,
        m.gender::TEXT,
        p.product_type::TEXT,
        COUNT(DISTINCT so.id)::INT AS total_orders,
        SUM(soi.quantity)::INT AS total_quantity,
        SUM(soi.quantity * p.unit_price) AS total_spent
    FROM member m
    JOIN sale_order so ON m.id = so.member_id
    JOIN sale_order_item soi ON so.id = soi.sale_order_id
    JOIN product p ON p.id = soi.product_id
    WHERE so.status = 'COMPLETED'
      AND EXTRACT(YEAR FROM AGE(CURRENT_DATE, m.dob)) BETWEEN 19 AND 60
      AND (gender_param IS NULL OR m.gender = gender_param)
      AND (product_type_param IS NULL OR p.product_type = product_type_param)
      AND (
          age_group_param IS NULL OR
          (age_group_param = '19-25' AND EXTRACT(YEAR FROM AGE(CURRENT_DATE, m.dob)) BETWEEN 19 AND 25) OR
          (age_group_param = '26-35' AND EXTRACT(YEAR FROM AGE(CURRENT_DATE, m.dob)) BETWEEN 26 AND 35) OR
          (age_group_param = '36-45' AND EXTRACT(YEAR FROM AGE(CURRENT_DATE, m.dob)) BETWEEN 36 AND 45) OR
          (age_group_param = '46-60' AND EXTRACT(YEAR FROM AGE(CURRENT_DATE, m.dob)) BETWEEN 46 AND 60)
      )
      AND (start_date IS NULL OR so.order_datetime >= start_date)
      AND (end_date IS NULL OR so.order_datetime <= end_date)
    GROUP BY m.id, m.username, m.dob, m.gender, p.product_type
    ORDER BY
      CASE 
        WHEN sort_by = 'total_spent' THEN SUM(soi.quantity * p.unit_price)
        WHEN sort_by = 'total_orders' THEN COUNT(DISTINCT so.id)
        WHEN sort_by = 'total_quantity' THEN SUM(soi.quantity)
        ELSE NULL
      END DESC,
      m.id ASC; -- Secondary sort by member ID
END;
$$;


--
-- TOC entry 252 (class 1255 OID 16586)
-- Name: get_top_selling_products(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_top_selling_products(limit_count integer DEFAULT 10) RETURNS TABLE(product_id integer, product_name text, product_type text, total_units_sold integer, total_revenue numeric)
    LANGUAGE plpgsql
    AS $$
BEGIN
    RETURN QUERY
    SELECT 
        p.id,
        p.name::TEXT,
        p.product_type::TEXT,
        SUM(soi.quantity)::INT AS total_units_sold,
        SUM(soi.quantity * p.unit_price) AS total_revenue
    FROM product p
    JOIN sale_order_item soi ON soi.product_id = p.id
    JOIN sale_order so ON so.id = soi.sale_order_id
    WHERE so.status = 'COMPLETED'
    GROUP BY p.id, p.name, p.product_type
    ORDER BY total_units_sold DESC
    LIMIT limit_count;
END;
$$;


--
-- TOC entry 233 (class 1255 OID 16521)
-- Name: update_review(integer, integer, integer, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_review(p_member_id integer, p_review_id integer, p_new_rating integer, p_new_text text) RETURNS text
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_exists BOOLEAN;
BEGIN
    -- Check if review belongs to the member
    SELECT EXISTS (
        SELECT 1 FROM review
        WHERE id = p_review_id AND member_id = p_member_id
    ) INTO v_exists;

    IF NOT v_exists THEN
        RETURN 'You can only update your own reviews.';
    END IF;

    -- Update review
    UPDATE review
    SET rating = p_new_rating,
        review_text = p_new_text,
        last_updated = CURRENT_TIMESTAMP
    WHERE id = p_review_id;

    RETURN 'Review updated successfully.';
END;
$$;


--
-- TOC entry 230 (class 1259 OID 16547)
-- Name: comment; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.comment (
    id integer NOT NULL,
    member_id integer,
    review_id integer,
    comment_text text,
    parent_comment_id integer,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- TOC entry 229 (class 1259 OID 16546)
-- Name: comment_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.comment_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 4975 (class 0 OID 0)
-- Dependencies: 229
-- Name: comment_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.comment_id_seq OWNED BY public.comment.id;


--
-- TOC entry 217 (class 1259 OID 16454)
-- Name: member; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.member (
    id integer NOT NULL,
    username character varying(50) NOT NULL,
    email character varying(50) NOT NULL,
    dob date NOT NULL,
    password character varying(255) NOT NULL,
    role integer NOT NULL,
    gender character(1) NOT NULL
);


--
-- TOC entry 218 (class 1259 OID 16457)
-- Name: member_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.member_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 4976 (class 0 OID 0)
-- Dependencies: 218
-- Name: member_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.member_id_seq OWNED BY public.member.id;


--
-- TOC entry 219 (class 1259 OID 16458)
-- Name: member_role; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.member_role (
    id integer NOT NULL,
    name character varying(25)
);


--
-- TOC entry 220 (class 1259 OID 16461)
-- Name: member_role_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.member_role_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 4977 (class 0 OID 0)
-- Dependencies: 220
-- Name: member_role_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.member_role_id_seq OWNED BY public.member_role.id;


--
-- TOC entry 221 (class 1259 OID 16462)
-- Name: product; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product (
    id integer NOT NULL,
    name character varying(255),
    description text,
    unit_price numeric NOT NULL,
    stock_quantity numeric DEFAULT 0 NOT NULL,
    country character varying(100),
    product_type character varying(50),
    image_url character varying(255) DEFAULT '/images/product.png'::character varying,
    manufactured_on timestamp without time zone
);


--
-- TOC entry 222 (class 1259 OID 16469)
-- Name: product_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.product_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 4978 (class 0 OID 0)
-- Dependencies: 222
-- Name: product_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.product_id_seq OWNED BY public.product.id;


--
-- TOC entry 228 (class 1259 OID 16524)
-- Name: review; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.review (
    id integer NOT NULL,
    member_id integer,
    product_id integer,
    rating integer,
    review_text text,
    last_updated timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT review_rating_check CHECK (((rating >= 1) AND (rating <= 5)))
);


--
-- TOC entry 227 (class 1259 OID 16523)
-- Name: review_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.review_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 4979 (class 0 OID 0)
-- Dependencies: 227
-- Name: review_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.review_id_seq OWNED BY public.review.id;


--
-- TOC entry 223 (class 1259 OID 16470)
-- Name: sale_order; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sale_order (
    id integer NOT NULL,
    member_id integer,
    order_datetime timestamp without time zone NOT NULL,
    status character varying(10)
);


--
-- TOC entry 224 (class 1259 OID 16473)
-- Name: sale_order_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.sale_order_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 4980 (class 0 OID 0)
-- Dependencies: 224
-- Name: sale_order_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.sale_order_id_seq OWNED BY public.sale_order.id;


--
-- TOC entry 225 (class 1259 OID 16474)
-- Name: sale_order_item; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sale_order_item (
    id integer NOT NULL,
    sale_order_id integer NOT NULL,
    product_id integer NOT NULL,
    quantity numeric NOT NULL
);


--
-- TOC entry 226 (class 1259 OID 16479)
-- Name: sale_order_item_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.sale_order_item_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 4981 (class 0 OID 0)
-- Dependencies: 226
-- Name: sale_order_item_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.sale_order_item_id_seq OWNED BY public.sale_order_item.id;


--
-- TOC entry 4793 (class 2604 OID 16550)
-- Name: comment id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comment ALTER COLUMN id SET DEFAULT nextval('public.comment_id_seq'::regclass);


--
-- TOC entry 4784 (class 2604 OID 16480)
-- Name: member id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member ALTER COLUMN id SET DEFAULT nextval('public.member_id_seq'::regclass);


--
-- TOC entry 4785 (class 2604 OID 16481)
-- Name: member_role id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member_role ALTER COLUMN id SET DEFAULT nextval('public.member_role_id_seq'::regclass);


--
-- TOC entry 4786 (class 2604 OID 16482)
-- Name: product id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product ALTER COLUMN id SET DEFAULT nextval('public.product_id_seq'::regclass);


--
-- TOC entry 4791 (class 2604 OID 16527)
-- Name: review id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review ALTER COLUMN id SET DEFAULT nextval('public.review_id_seq'::regclass);


--
-- TOC entry 4789 (class 2604 OID 16483)
-- Name: sale_order id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order ALTER COLUMN id SET DEFAULT nextval('public.sale_order_id_seq'::regclass);


--
-- TOC entry 4790 (class 2604 OID 16484)
-- Name: sale_order_item id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order_item ALTER COLUMN id SET DEFAULT nextval('public.sale_order_item_id_seq'::regclass);


--
-- TOC entry 4815 (class 2606 OID 16555)
-- Name: comment comment_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comment
    ADD CONSTRAINT comment_pkey PRIMARY KEY (id);


--
-- TOC entry 4797 (class 2606 OID 16486)
-- Name: member member_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member
    ADD CONSTRAINT member_email_key UNIQUE (email);


--
-- TOC entry 4799 (class 2606 OID 16488)
-- Name: member member_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member
    ADD CONSTRAINT member_pkey PRIMARY KEY (id);


--
-- TOC entry 4803 (class 2606 OID 16490)
-- Name: member_role member_role_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member_role
    ADD CONSTRAINT member_role_pkey PRIMARY KEY (id);


--
-- TOC entry 4801 (class 2606 OID 16492)
-- Name: member member_username_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member
    ADD CONSTRAINT member_username_key UNIQUE (username);


--
-- TOC entry 4811 (class 2606 OID 16535)
-- Name: review one_review_per_product_per_member; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review
    ADD CONSTRAINT one_review_per_product_per_member UNIQUE (member_id, product_id);


--
-- TOC entry 4805 (class 2606 OID 16494)
-- Name: product product_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product
    ADD CONSTRAINT product_pkey PRIMARY KEY (id);


--
-- TOC entry 4813 (class 2606 OID 16533)
-- Name: review review_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review
    ADD CONSTRAINT review_pkey PRIMARY KEY (id);


--
-- TOC entry 4809 (class 2606 OID 16496)
-- Name: sale_order_item sale_order_item_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order_item
    ADD CONSTRAINT sale_order_item_pkey PRIMARY KEY (id);


--
-- TOC entry 4807 (class 2606 OID 16498)
-- Name: sale_order sale_order_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order
    ADD CONSTRAINT sale_order_pkey PRIMARY KEY (id);


--
-- TOC entry 4822 (class 2606 OID 16556)
-- Name: comment comment_member_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comment
    ADD CONSTRAINT comment_member_id_fkey FOREIGN KEY (member_id) REFERENCES public.member(id) ON DELETE CASCADE;


--
-- TOC entry 4823 (class 2606 OID 16566)
-- Name: comment comment_parent_comment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comment
    ADD CONSTRAINT comment_parent_comment_id_fkey FOREIGN KEY (parent_comment_id) REFERENCES public.comment(id) ON DELETE CASCADE;


--
-- TOC entry 4824 (class 2606 OID 16561)
-- Name: comment comment_review_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comment
    ADD CONSTRAINT comment_review_id_fkey FOREIGN KEY (review_id) REFERENCES public.review(id) ON DELETE CASCADE;


--
-- TOC entry 4816 (class 2606 OID 16499)
-- Name: member fk_member_role_id; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member
    ADD CONSTRAINT fk_member_role_id FOREIGN KEY (role) REFERENCES public.member_role(id);


--
-- TOC entry 4818 (class 2606 OID 16504)
-- Name: sale_order_item fk_sale_order_item_product; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order_item
    ADD CONSTRAINT fk_sale_order_item_product FOREIGN KEY (product_id) REFERENCES public.product(id);


--
-- TOC entry 4819 (class 2606 OID 16509)
-- Name: sale_order_item fk_sale_order_item_sale_order; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order_item
    ADD CONSTRAINT fk_sale_order_item_sale_order FOREIGN KEY (sale_order_id) REFERENCES public.sale_order(id);


--
-- TOC entry 4817 (class 2606 OID 16514)
-- Name: sale_order fk_sale_order_member; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order
    ADD CONSTRAINT fk_sale_order_member FOREIGN KEY (member_id) REFERENCES public.member(id);


--
-- TOC entry 4820 (class 2606 OID 16536)
-- Name: review review_member_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review
    ADD CONSTRAINT review_member_id_fkey FOREIGN KEY (member_id) REFERENCES public.member(id) ON DELETE CASCADE;


--
-- TOC entry 4821 (class 2606 OID 16541)
-- Name: review review_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review
    ADD CONSTRAINT review_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.product(id) ON DELETE CASCADE;


-- Completed on 2025-07-03 22:35:51

--
-- PostgreSQL database dump complete
--

