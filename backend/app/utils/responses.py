from flask import jsonify

def success_response(data=None, message="Success", status_code=200):
    """
    Standard successful JSON API wrapper.
    """
    return jsonify({
        "success": True,
        "message": message,
        "data": data
    }), status_code

def error_response(message="Error", errors=None, status_code=400):
    """
    Standard error/failure JSON API wrapper.
    """
    return jsonify({
        "success": False,
        "message": message,
        "errors": errors
    }), status_code

def created_response(data=None, message="Created successfully"):
    """
    Return standard 201 Created payload using the success wrapper.
    """
    return success_response(data=data, message=message, status_code=201)
