-- Permit the AI resource builder to store generated Markdown lesson materials.
update storage.buckets
set allowed_mime_types = array[
  'application/pdf',
  'text/markdown',
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
]
where id = 'resources';
