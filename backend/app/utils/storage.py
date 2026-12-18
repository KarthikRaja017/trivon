import os
import io
import mimetypes
from supabase import create_client, Client
from werkzeug.utils import secure_filename

# Get env variables, but don't crash on import if missing
url = os.environ.get("SUPABASE_URL", "")
key = os.environ.get("SUPABASE_KEY", "")

_supabase: Client | None = None
if url and key:
    try:
        _supabase = create_client(url, key)
    except Exception as e:
        print(f"Warning: Failed to initialize Supabase client: {e}")

# The name of the bucket you created in Supabase (should be public)
BUCKET_NAME = "documents"

def upload_file_to_supabase(file, folder_path: str) -> str:
    """
    Uploads a Flask FileStorage object to Supabase storage.
    Returns the public URL of the uploaded file.
    """
    if not _supabase:
        raise ValueError("Supabase is not configured. Please set SUPABASE_URL and SUPABASE_KEY.")

    filename = secure_filename(file.filename)
    # Ensure no leading slashes in path
    clean_folder = folder_path.strip("/")
    destination_path = f"{clean_folder}/{filename}"

    # Get file bytes
    file_bytes = file.read()
    # Reset pointer if it needs to be read again
    file.seek(0)
    
    mime_type = file.mimetype or mimetypes.guess_type(filename)[0] or "application/octet-stream"

    # Upload to Supabase bucket
    # We use io.BytesIO so supabase-py can process the bytes correctly.
    # Note: supabase-py v2 requires a byte-like object or bytes
    res = _supabase.storage.from_(BUCKET_NAME).upload(
        path=destination_path,
        file=file_bytes,
        file_options={"content-type": mime_type, "upsert": "true"}
    )

    # Generate the public URL
    public_url_res = _supabase.storage.from_(BUCKET_NAME).get_public_url(destination_path)
    return public_url_res

def delete_file_from_supabase(file_path: str):
    """
    Deletes a file from Supabase storage based on its relative path within the bucket.
    """
    if not _supabase:
        return
    
    # We only need the relative path inside the bucket, e.g., 'residents/123/doc.pdf'
    # If the provided path is a full URL, we extract the trailing path
    if BUCKET_NAME in file_path:
        parts = file_path.split(f"/{BUCKET_NAME}/")
        if len(parts) > 1:
            file_path = parts[1]

    try:
        _supabase.storage.from_(BUCKET_NAME).remove([file_path])
    except Exception as e:
        print(f"Warning: Failed to delete file {file_path} from Supabase: {e}")
