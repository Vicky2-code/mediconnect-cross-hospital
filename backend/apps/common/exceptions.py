from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import exception_handler

STATUS_CODES = {
    status.HTTP_400_BAD_REQUEST: "validation_error",
    status.HTTP_401_UNAUTHORIZED: "authentication_required",
    status.HTTP_403_FORBIDDEN: "permission_denied",
    status.HTTP_404_NOT_FOUND: "not_found",
    status.HTTP_405_METHOD_NOT_ALLOWED: "method_not_allowed",
    status.HTTP_409_CONFLICT: "conflict",
    status.HTTP_413_REQUEST_ENTITY_TOO_LARGE: "file_too_large",
    status.HTTP_415_UNSUPPORTED_MEDIA_TYPE: "unsupported_media_type",
    status.HTTP_429_TOO_MANY_REQUESTS: "rate_limited",
}


def _first_message(value):
    if isinstance(value, (list, tuple)):
        return _first_message(value[0]) if value else "Invalid value."
    if isinstance(value, dict):
        for item in value.values():
            return _first_message(item)
        return "Invalid value."
    return str(value)


def _flatten_fields(data):
    fields = {}
    if isinstance(data, dict):
        for key, value in data.items():
            if key in {"detail", "code", "fields", "non_field_errors"}:
                if key == "non_field_errors":
                    fields["non_field_errors"] = _first_message(value)
                continue
            fields[key] = _first_message(value)
    return fields


def custom_exception_handler(exc, context):
    response = exception_handler(exc, context)

    if response is None:
        import logging

        logging.getLogger("mediconnect.api").exception("Unhandled API exception", exc_info=exc)
        return Response(
            {
                "detail": "An unexpected server error occurred.",
                "code": "server_error",
                "fields": {},
            },
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    data = response.data
    code = STATUS_CODES.get(response.status_code, "error")
    detail = None
    fields = {}

    if isinstance(data, dict):
        if "detail" in data:
            detail = _first_message(data["detail"])
        fields = _flatten_fields(data)
        if fields and detail is None:
            detail = "Please correct the highlighted fields."
        if isinstance(exc, ValidationError):
            code = "validation_error"
    elif isinstance(data, list):
        detail = _first_message(data)
    else:
        detail = str(data)

    if not detail:
        detail = "Request could not be completed."

    response.data = {"detail": detail, "code": code, "fields": fields}
    return response
