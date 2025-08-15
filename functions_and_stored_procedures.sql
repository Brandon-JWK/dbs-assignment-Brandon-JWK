--
-- PostgreSQL database dump
--

-- Dumped from database version 17.5
-- Dumped by pg_dump version 17.5

-- Started on 2025-08-15 16:22:45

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
-- TOC entry 239 (class 1255 OID 26368)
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
-- TOC entry 240 (class 1255 OID 26369)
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
-- TOC entry 252 (class 1255 OID 26370)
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
-- TOC entry 253 (class 1255 OID 26371)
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
-- TOC entry 254 (class 1255 OID 26372)
-- Name: get_age_group_spending(text, numeric, numeric); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_age_group_spending(gender_param text, min_member_spending numeric, min_total_spending numeric) RETURNS TABLE(age_group text, total_spending numeric, member_count integer)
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
            CASE
                WHEN EXTRACT(YEAR FROM AGE(CURRENT_DATE, m.dob)) BETWEEN 19 AND 25 THEN '19-25'
                WHEN EXTRACT(YEAR FROM AGE(CURRENT_DATE, m.dob)) BETWEEN 26 AND 35 THEN '26-35'
                WHEN EXTRACT(YEAR FROM AGE(CURRENT_DATE, m.dob)) BETWEEN 36 AND 45 THEN '36-45'
                WHEN EXTRACT(YEAR FROM AGE(CURRENT_DATE, m.dob)) BETWEEN 46 AND 60 THEN '46-60'
                ELSE NULL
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
    WHERE grouped.computed_age_group IS NOT NULL
    GROUP BY grouped.computed_age_group
    HAVING SUM(grouped.member_spent) >= min_total_spending;
END;
$$;


--
-- TOC entry 255 (class 1255 OID 26373)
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
-- TOC entry 256 (class 1255 OID 26374)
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
-- TOC entry 257 (class 1255 OID 26375)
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
-- TOC entry 258 (class 1255 OID 26376)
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
-- TOC entry 259 (class 1255 OID 26377)
-- Name: get_top_selling_products(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_top_selling_products(limit_count integer) RETURNS TABLE(product_id integer, name text, product_type text, total_units_sold integer, total_revenue numeric)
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
-- TOC entry 261 (class 1255 OID 27435)
-- Name: place_orders(integer, integer, integer, integer); Type: PROCEDURE; Schema: public; Owner: -
--

CREATE PROCEDURE public.place_orders(IN p_member_id integer, INOUT order_id integer DEFAULT NULL::integer, INOUT processed_count integer DEFAULT 0, INOUT skipped_count integer DEFAULT 0)
    LANGUAGE plpgsql
    AS $$
DECLARE
  rec RECORD;
  v_item_total_qty NUMERIC;
BEGIN
  -- init OUT params
  order_id := NULL;
  processed_count := 0;
  skipped_count := 0;

  -- Iterate cart items for this member in a stable order
  FOR rec IN
    SELECT
      ci.id         AS cart_item_id,
      ci.product_id AS product_id,
      ci.quantity::NUMERIC AS qty,  -- cart_item.quantity is INT; cast to NUMERIC
      p.stock_quantity AS stock_qty  -- NUMERIC
    FROM cart_item ci
    JOIN cart c    ON c.id = ci.cart_id
    JOIN product p ON p.id = ci.product_id
    WHERE c.member_id = p_member_id
    ORDER BY ci.id
  LOOP
    v_item_total_qty := rec.qty;

    -- Per-item subtransaction so one failure doesn’t abort the whole order
    BEGIN
      -- 1) Atomically deduct stock to prevent oversell under concurrency
      UPDATE product
         SET stock_quantity = stock_quantity - v_item_total_qty
       WHERE id = rec.product_id
         AND stock_quantity >= v_item_total_qty;

      IF NOT FOUND THEN
        -- Not enough stock (or product missing) -> skip this item
        skipped_count := skipped_count + 1;
        CONTINUE;
      END IF;

      -- 2) Create the sale_order once (only when first item succeeds)
      IF order_id IS NULL THEN
        INSERT INTO sale_order (member_id, order_datetime, status)
        VALUES (p_member_id, NOW(), 'PACKING')
        RETURNING id INTO order_id;
      END IF;

      -- 3) Insert the sale_order_item (quantity is NUMERIC)
      INSERT INTO sale_order_item (sale_order_id, product_id, quantity)
      VALUES (order_id, rec.product_id, v_item_total_qty);

      -- 4) Remove processed item from cart
      DELETE FROM cart_item WHERE id = rec.cart_item_id;

      processed_count := processed_count + 1;

    EXCEPTION WHEN OTHERS THEN
      -- Roll back only this item's work and continue
      skipped_count := skipped_count + 1;
      RAISE NOTICE 'Skipping cart_item % (product %): %',
                   rec.cart_item_id, rec.product_id, SQLERRM;
    END;
  END LOOP;
END;
$$;


--
-- TOC entry 260 (class 1255 OID 26378)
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
-- TOC entry 217 (class 1259 OID 26385)
-- Name: cart; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.cart (
    id integer NOT NULL,
    member_id integer NOT NULL,
    created_at timestamp(6) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(6) without time zone NOT NULL
);


--
-- TOC entry 218 (class 1259 OID 26389)
-- Name: cart_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.cart_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5022 (class 0 OID 0)
-- Dependencies: 218
-- Name: cart_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.cart_id_seq OWNED BY public.cart.id;


--
-- TOC entry 219 (class 1259 OID 26390)
-- Name: cart_item; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.cart_item (
    id integer NOT NULL,
    cart_id integer NOT NULL,
    product_id integer NOT NULL,
    quantity integer DEFAULT 1 NOT NULL,
    added_at timestamp(6) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- TOC entry 220 (class 1259 OID 26395)
-- Name: cart_item_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.cart_item_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5023 (class 0 OID 0)
-- Dependencies: 220
-- Name: cart_item_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.cart_item_id_seq OWNED BY public.cart_item.id;


--
-- TOC entry 221 (class 1259 OID 26396)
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
-- TOC entry 222 (class 1259 OID 26402)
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
-- TOC entry 5024 (class 0 OID 0)
-- Dependencies: 222
-- Name: comment_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.comment_id_seq OWNED BY public.comment.id;


--
-- TOC entry 223 (class 1259 OID 26403)
-- Name: discount; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.discount (
    id integer NOT NULL,
    type text NOT NULL,
    description text NOT NULL,
    discount_value double precision NOT NULL,
    min_quantity integer,
    min_amount double precision,
    start_date timestamp(3) without time zone NOT NULL,
    end_date timestamp(3) without time zone NOT NULL
);


--
-- TOC entry 224 (class 1259 OID 26408)
-- Name: discount_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.discount_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5025 (class 0 OID 0)
-- Dependencies: 224
-- Name: discount_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.discount_id_seq OWNED BY public.discount.id;


--
-- TOC entry 225 (class 1259 OID 26409)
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
-- TOC entry 226 (class 1259 OID 26412)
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
-- TOC entry 5026 (class 0 OID 0)
-- Dependencies: 226
-- Name: member_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.member_id_seq OWNED BY public.member.id;


--
-- TOC entry 227 (class 1259 OID 26413)
-- Name: member_role; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.member_role (
    id integer NOT NULL,
    name character varying(25)
);


--
-- TOC entry 228 (class 1259 OID 26416)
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
-- TOC entry 5027 (class 0 OID 0)
-- Dependencies: 228
-- Name: member_role_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.member_role_id_seq OWNED BY public.member_role.id;


--
-- TOC entry 238 (class 1259 OID 27408)
-- Name: order_discount; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.order_discount (
    sale_order_id integer NOT NULL,
    discount_id integer NOT NULL
);


--
-- TOC entry 229 (class 1259 OID 26417)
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
-- TOC entry 237 (class 1259 OID 27403)
-- Name: product_discount; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_discount (
    product_id integer NOT NULL,
    discount_id integer NOT NULL
);


--
-- TOC entry 230 (class 1259 OID 26424)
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
-- TOC entry 5028 (class 0 OID 0)
-- Dependencies: 230
-- Name: product_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.product_id_seq OWNED BY public.product.id;


--
-- TOC entry 231 (class 1259 OID 26425)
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
-- TOC entry 232 (class 1259 OID 26432)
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
-- TOC entry 5029 (class 0 OID 0)
-- Dependencies: 232
-- Name: review_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.review_id_seq OWNED BY public.review.id;


--
-- TOC entry 233 (class 1259 OID 26433)
-- Name: sale_order; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sale_order (
    id integer NOT NULL,
    member_id integer,
    order_datetime timestamp without time zone NOT NULL,
    status character varying(10)
);


--
-- TOC entry 234 (class 1259 OID 26436)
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
-- TOC entry 5030 (class 0 OID 0)
-- Dependencies: 234
-- Name: sale_order_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.sale_order_id_seq OWNED BY public.sale_order.id;


--
-- TOC entry 235 (class 1259 OID 26437)
-- Name: sale_order_item; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sale_order_item (
    id integer NOT NULL,
    sale_order_id integer NOT NULL,
    product_id integer NOT NULL,
    quantity numeric NOT NULL
);


--
-- TOC entry 236 (class 1259 OID 26442)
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
-- TOC entry 5031 (class 0 OID 0)
-- Dependencies: 236
-- Name: sale_order_item_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.sale_order_item_id_seq OWNED BY public.sale_order_item.id;


--
-- TOC entry 4807 (class 2604 OID 26449)
-- Name: cart id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cart ALTER COLUMN id SET DEFAULT nextval('public.cart_id_seq'::regclass);


--
-- TOC entry 4809 (class 2604 OID 26450)
-- Name: cart_item id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cart_item ALTER COLUMN id SET DEFAULT nextval('public.cart_item_id_seq'::regclass);


--
-- TOC entry 4812 (class 2604 OID 26451)
-- Name: comment id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comment ALTER COLUMN id SET DEFAULT nextval('public.comment_id_seq'::regclass);


--
-- TOC entry 4814 (class 2604 OID 26452)
-- Name: discount id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discount ALTER COLUMN id SET DEFAULT nextval('public.discount_id_seq'::regclass);


--
-- TOC entry 4815 (class 2604 OID 26453)
-- Name: member id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member ALTER COLUMN id SET DEFAULT nextval('public.member_id_seq'::regclass);


--
-- TOC entry 4816 (class 2604 OID 26454)
-- Name: member_role id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member_role ALTER COLUMN id SET DEFAULT nextval('public.member_role_id_seq'::regclass);


--
-- TOC entry 4817 (class 2604 OID 26455)
-- Name: product id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product ALTER COLUMN id SET DEFAULT nextval('public.product_id_seq'::regclass);


--
-- TOC entry 4820 (class 2604 OID 26456)
-- Name: review id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review ALTER COLUMN id SET DEFAULT nextval('public.review_id_seq'::regclass);


--
-- TOC entry 4822 (class 2604 OID 26457)
-- Name: sale_order id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order ALTER COLUMN id SET DEFAULT nextval('public.sale_order_id_seq'::regclass);


--
-- TOC entry 4823 (class 2604 OID 26458)
-- Name: sale_order_item id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order_item ALTER COLUMN id SET DEFAULT nextval('public.sale_order_item_id_seq'::regclass);


--
-- TOC entry 4829 (class 2606 OID 26461)
-- Name: cart_item cart_item_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cart_item
    ADD CONSTRAINT cart_item_pkey PRIMARY KEY (id);


--
-- TOC entry 4827 (class 2606 OID 26463)
-- Name: cart cart_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cart
    ADD CONSTRAINT cart_pkey PRIMARY KEY (id);


--
-- TOC entry 4831 (class 2606 OID 26465)
-- Name: comment comment_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comment
    ADD CONSTRAINT comment_pkey PRIMARY KEY (id);


--
-- TOC entry 4833 (class 2606 OID 26467)
-- Name: discount discount_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discount
    ADD CONSTRAINT discount_pkey PRIMARY KEY (id);


--
-- TOC entry 4835 (class 2606 OID 26469)
-- Name: member member_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member
    ADD CONSTRAINT member_email_key UNIQUE (email);


--
-- TOC entry 4837 (class 2606 OID 26471)
-- Name: member member_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member
    ADD CONSTRAINT member_pkey PRIMARY KEY (id);


--
-- TOC entry 4841 (class 2606 OID 26473)
-- Name: member_role member_role_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member_role
    ADD CONSTRAINT member_role_pkey PRIMARY KEY (id);


--
-- TOC entry 4839 (class 2606 OID 26475)
-- Name: member member_username_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member
    ADD CONSTRAINT member_username_key UNIQUE (username);


--
-- TOC entry 4845 (class 2606 OID 26477)
-- Name: review one_review_per_product_per_member; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review
    ADD CONSTRAINT one_review_per_product_per_member UNIQUE (member_id, product_id);


--
-- TOC entry 4855 (class 2606 OID 27412)
-- Name: order_discount order_discount_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_discount
    ADD CONSTRAINT order_discount_pkey PRIMARY KEY (sale_order_id, discount_id);


--
-- TOC entry 4853 (class 2606 OID 27407)
-- Name: product_discount product_discount_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_discount
    ADD CONSTRAINT product_discount_pkey PRIMARY KEY (product_id, discount_id);


--
-- TOC entry 4843 (class 2606 OID 26479)
-- Name: product product_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product
    ADD CONSTRAINT product_pkey PRIMARY KEY (id);


--
-- TOC entry 4847 (class 2606 OID 26481)
-- Name: review review_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review
    ADD CONSTRAINT review_pkey PRIMARY KEY (id);


--
-- TOC entry 4851 (class 2606 OID 26483)
-- Name: sale_order_item sale_order_item_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order_item
    ADD CONSTRAINT sale_order_item_pkey PRIMARY KEY (id);


--
-- TOC entry 4849 (class 2606 OID 26485)
-- Name: sale_order sale_order_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order
    ADD CONSTRAINT sale_order_pkey PRIMARY KEY (id);


--
-- TOC entry 4825 (class 1259 OID 26492)
-- Name: cart_member_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX cart_member_id_key ON public.cart USING btree (member_id);


--
-- TOC entry 4857 (class 2606 OID 26514)
-- Name: cart_item cart_item_cart_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cart_item
    ADD CONSTRAINT cart_item_cart_id_fkey FOREIGN KEY (cart_id) REFERENCES public.cart(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- TOC entry 4858 (class 2606 OID 26519)
-- Name: cart_item cart_item_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cart_item
    ADD CONSTRAINT cart_item_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.product(id) ON UPDATE CASCADE;


--
-- TOC entry 4856 (class 2606 OID 26524)
-- Name: cart cart_member_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cart
    ADD CONSTRAINT cart_member_id_fkey FOREIGN KEY (member_id) REFERENCES public.member(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- TOC entry 4859 (class 2606 OID 26529)
-- Name: comment comment_member_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comment
    ADD CONSTRAINT comment_member_id_fkey FOREIGN KEY (member_id) REFERENCES public.member(id) ON DELETE CASCADE;


--
-- TOC entry 4860 (class 2606 OID 26534)
-- Name: comment comment_parent_comment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comment
    ADD CONSTRAINT comment_parent_comment_id_fkey FOREIGN KEY (parent_comment_id) REFERENCES public.comment(id) ON DELETE CASCADE;


--
-- TOC entry 4861 (class 2606 OID 26539)
-- Name: comment comment_review_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comment
    ADD CONSTRAINT comment_review_id_fkey FOREIGN KEY (review_id) REFERENCES public.review(id) ON DELETE CASCADE;


--
-- TOC entry 4862 (class 2606 OID 26544)
-- Name: member fk_member_role_id; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member
    ADD CONSTRAINT fk_member_role_id FOREIGN KEY (role) REFERENCES public.member_role(id);


--
-- TOC entry 4866 (class 2606 OID 26549)
-- Name: sale_order_item fk_sale_order_item_product; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order_item
    ADD CONSTRAINT fk_sale_order_item_product FOREIGN KEY (product_id) REFERENCES public.product(id);


--
-- TOC entry 4867 (class 2606 OID 26554)
-- Name: sale_order_item fk_sale_order_item_sale_order; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order_item
    ADD CONSTRAINT fk_sale_order_item_sale_order FOREIGN KEY (sale_order_id) REFERENCES public.sale_order(id);


--
-- TOC entry 4865 (class 2606 OID 26559)
-- Name: sale_order fk_sale_order_member; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order
    ADD CONSTRAINT fk_sale_order_member FOREIGN KEY (member_id) REFERENCES public.member(id);


--
-- TOC entry 4870 (class 2606 OID 27428)
-- Name: order_discount order_discount_discount_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_discount
    ADD CONSTRAINT order_discount_discount_id_fkey FOREIGN KEY (discount_id) REFERENCES public.discount(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- TOC entry 4871 (class 2606 OID 27423)
-- Name: order_discount order_discount_sale_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_discount
    ADD CONSTRAINT order_discount_sale_order_id_fkey FOREIGN KEY (sale_order_id) REFERENCES public.sale_order(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- TOC entry 4868 (class 2606 OID 27418)
-- Name: product_discount product_discount_discount_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_discount
    ADD CONSTRAINT product_discount_discount_id_fkey FOREIGN KEY (discount_id) REFERENCES public.discount(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- TOC entry 4869 (class 2606 OID 27413)
-- Name: product_discount product_discount_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_discount
    ADD CONSTRAINT product_discount_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.product(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- TOC entry 4863 (class 2606 OID 26564)
-- Name: review review_member_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review
    ADD CONSTRAINT review_member_id_fkey FOREIGN KEY (member_id) REFERENCES public.member(id) ON DELETE CASCADE;


--
-- TOC entry 4864 (class 2606 OID 26569)
-- Name: review review_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review
    ADD CONSTRAINT review_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.product(id) ON DELETE CASCADE;


-- Completed on 2025-08-15 16:22:45

--
-- PostgreSQL database dump complete
--

