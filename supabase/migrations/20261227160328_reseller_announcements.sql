BEGIN;

CREATE TABLE public.platform_announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 120),
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 6000),
  action_label text NOT NULL DEFAULT '' CHECK (char_length(action_label) <= 60),
  action_path text NOT NULL DEFAULT '' CHECK (action_path IN ('', '/reseller/customers', '/reseller/help', '/reseller/support', '/reseller/updates')),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  CHECK ((action_path = '' AND action_label = '') OR (action_path <> '' AND btrim(action_label) <> ''))
);

CREATE TABLE public.platform_announcement_receipts (
  announcement_id uuid NOT NULL REFERENCES public.platform_announcements(id) ON DELETE CASCADE,
  revision integer NOT NULL CHECK (revision > 0),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  acknowledged_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (announcement_id, revision, user_id)
);
CREATE INDEX platform_announcements_published ON public.platform_announcements(published_at DESC) WHERE status = 'published';
CREATE INDEX platform_receipts_user ON public.platform_announcement_receipts(user_id);

CREATE FUNCTION public.prepare_platform_announcement() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  NEW.title := btrim(NEW.title);
  NEW.body := btrim(NEW.body);
  NEW.action_label := btrim(NEW.action_label);
  NEW.updated_at := clock_timestamp();
  IF TG_OP = 'INSERT' THEN
    NEW.revision := CASE WHEN NEW.status = 'published' THEN 1 ELSE 0 END;
    NEW.published_at := CASE WHEN NEW.status = 'published' THEN NEW.updated_at ELSE NULL END;
    NEW.created_at := NEW.updated_at;
  ELSE
    NEW.id := OLD.id;
    NEW.created_at := OLD.created_at;
    NEW.revision := OLD.revision;
    NEW.published_at := OLD.published_at;
    IF NEW.status = 'published' AND (
      OLD.status <> 'published' OR
      (NEW.title, NEW.body, NEW.action_label, NEW.action_path)
      IS DISTINCT FROM (OLD.title, OLD.body, OLD.action_label, OLD.action_path)
    ) THEN
      NEW.revision := OLD.revision + 1;
      NEW.published_at := NEW.updated_at;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.prepare_platform_announcement() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER prepare_platform_announcement BEFORE INSERT OR UPDATE ON public.platform_announcements
FOR EACH ROW EXECUTE FUNCTION public.prepare_platform_announcement();

ALTER TABLE public.platform_announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_announcement_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.platform_announcements, public.platform_announcement_receipts FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.platform_announcements TO authenticated;
GRANT SELECT, INSERT ON public.platform_announcement_receipts TO authenticated;
GRANT ALL ON public.platform_announcements, public.platform_announcement_receipts TO service_role;

CREATE POLICY announcements_read ON public.platform_announcements FOR SELECT TO authenticated
USING (status = 'published' OR (SELECT public.is_admin()));
CREATE POLICY announcements_admin_insert ON public.platform_announcements FOR INSERT TO authenticated
WITH CHECK ((SELECT public.is_admin()));
CREATE POLICY announcements_admin_update ON public.platform_announcements FOR UPDATE TO authenticated
USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()));
CREATE POLICY announcement_receipts_read ON public.platform_announcement_receipts FOR SELECT TO authenticated
USING (user_id = (SELECT auth.uid()) OR (SELECT public.is_admin()));
CREATE POLICY announcement_receipts_acknowledge ON public.platform_announcement_receipts FOR INSERT TO authenticated
WITH CHECK (
  user_id = (SELECT auth.uid()) AND EXISTS (
    SELECT 1 FROM public.platform_announcements a
    WHERE a.id = announcement_id AND a.status = 'published' AND a.revision = platform_announcement_receipts.revision
  )
);

-- Informational only: announcing the upgrade never enrolls or changes an account.
INSERT INTO public.platform_announcements (id, title, body, action_label, action_path)
VALUES ('b9c28b7f-bdfb-4f32-9eab-32aba96c8990', 'Adding new customers with UMP',
E'The UMP upgrade changes how you choose a lineup and share player logins for new Trex M3U customers. Here is the day-to-day workflow.\n\nAdd the customer\nOpen Customers → Add Customer. Enter the customer details, then choose the duration and number of connections. For a trial, use Create Trial.\n\nChoose the lineup\nUnder Customer playlist, choose Full US Lineup or EZTV Curated Lineup. For the curated lineup, also choose Local stations: a local area, All local areas, or No local stations.\n\nShare the managed player login\nAfter creation, open View Credentials → Managed player login for each connection. Copy the server address, current username and current password shown there. In the customer’s app, choose Xtream Codes, or use the managed M3U playlist URL if the app accepts a playlist link.\n\nCheck setup before sending\nUse the managed player details shown in the dashboard, rather than the provider login. If you request a setup email, check its delivery status in View Credentials. If setup is still pending, refresh or contact Support; do not create another account.\n\nExisting customers keep their current setup unless their individual connection is upgraded. This announcement does not change or renew any account.',
'View customers', '/reseller/customers');

NOTIFY pgrst, 'reload schema';
COMMIT;
