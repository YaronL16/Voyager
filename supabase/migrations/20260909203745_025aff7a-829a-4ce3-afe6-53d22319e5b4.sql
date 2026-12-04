CREATE POLICY "receipts_update_members"
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'receipts'
  AND (
    private.is_trip_member(((storage.foldername(name))[1])::uuid, auth.uid())
    OR private.is_platform_admin(auth.uid())
  )
)
WITH CHECK (
  bucket_id = 'receipts'
  AND (
    private.is_trip_member(((storage.foldername(name))[1])::uuid, auth.uid())
    OR private.is_platform_admin(auth.uid())
  )
);