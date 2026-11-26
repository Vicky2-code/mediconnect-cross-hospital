from rest_framework import permissions


class RolePermission(permissions.BasePermission):
    allowed_roles: tuple[str, ...] = ()
    message = "You do not have permission to perform this action."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and getattr(user, "role", None) in self.allowed_roles
        )


class IsPatient(RolePermission):
    allowed_roles = ("patient",)


class IsDoctor(RolePermission):
    allowed_roles = ("doctor",)


class IsNurse(RolePermission):
    allowed_roles = ("nurse",)


class IsHospitalAdmin(RolePermission):
    allowed_roles = ("hospital_admin",)


class IsSuperAdmin(RolePermission):
    allowed_roles = ("super_admin",)


class IsClinicalStaff(RolePermission):
    allowed_roles = ("doctor", "nurse")


class IsStaff(RolePermission):
    allowed_roles = ("doctor", "nurse", "hospital_admin", "super_admin")


class IsAdminStaff(RolePermission):
    allowed_roles = ("hospital_admin", "super_admin")


class ReadOnlyOrStaff(permissions.BasePermission):
    def has_permission(self, request, view):
        if request.method in permissions.SAFE_METHODS:
            return True
        return getattr(request.user, "role", None) in (
            "doctor",
            "nurse",
            "hospital_admin",
            "super_admin",
        )
