CREATE POLICY "receipts_select_members"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'receipts'
  AND (
    private.is_trip_member(((storage.foldername(name))[1])::uuid, auth.uid())
    OR private.is_platform_admin(auth.uid())
  )
);

CREATE POLICY "receipts_insert_members"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'receipts'
  AND (
    private.is_trip_member(((storage.foldername(name))[1])::uuid, auth.uid())
    OR private.is_platform_admin(auth.uid())
  )
);

CREATE POLICY "receipts_delete_members"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'receipts'
  AND (
    private.is_trip_member(((storage.foldername(name))[1])::uuid, auth.uid())
    OR private.is_platform_admin(auth.uid())
  )
);