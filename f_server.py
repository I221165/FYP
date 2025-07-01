from flask import Flask
from flask_cors import CORS
from config import Config
from routes import Routes

# ======= Initialize Flask app & CORS =======
app = Flask(__name__)
CORS(app, resources={
    r"/*": {
        "origins": Config.CORS_ORIGINS,
        "methods": Config.CORS_METHODS,
        "allow_headers": Config.CORS_HEADERS
    }
})

# ======= Register all routes =======
Routes.register_routes(app)

# ======= Run Server =======
if __name__ == '__main__':
    app.run(port=Config.PORT, debug=Config.DEBUG)

