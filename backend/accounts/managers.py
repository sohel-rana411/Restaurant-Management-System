
from django.contrib.auth.models import BaseUserManager


class UserManager(BaseUserManager):

    def create_user(self, email, password=None, **extra_fields):

        if not email:
            raise ValueError("Email is required")

        email = self.normalize_email(email)

        user = self.model(
            email=email,
            **extra_fields
        )

        user.set_password(password)
        user.save(using=self._db)

        return user

    
    def create_superuser(self, email, password=None, **extra_fields):

        extra_fields['role'] = 'ADMIN'
        extra_fields['is_staff'] = True
        extra_fields['is_superuser'] = True
        extra_fields['is_active'] = True

        if not password:
            raise ValueError("Superuser password is required")

        return self.create_user(
            email,
            password,
            **extra_fields
        )
