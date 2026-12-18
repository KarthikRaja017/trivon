import os
from app import create_app

# Start the Flask app factory
app = create_app(os.getenv("FLASK_ENV", "development"))

if __name__ == "__main__":
    host = os.getenv("HOST", "0.0.0.0")
    port = int(os.getenv("PORT", 5001))
    debug = os.getenv("FLASK_ENV", "development") == "development" and os.getenv("FLASK_DEBUG", "1") == "1"
    
    print(f" * Starting Trivon Light Mode Auth Server on http://{host}:{port}")
    app.run(host=host, port=port, debug=debug)
