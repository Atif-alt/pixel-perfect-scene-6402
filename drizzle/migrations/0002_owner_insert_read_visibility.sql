DROP POLICY documents_read ON public.documents;
CREATE POLICY documents_read ON public.documents FOR SELECT TO authenticated USING (owner_id = auth.uid() OR public.doc_access(id));
REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE(display_name) ON public.profiles TO authenticated;