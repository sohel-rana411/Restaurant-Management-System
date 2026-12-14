
import re

from rest_framework import serializers
from .models import User


class RegisterSerializer(serializers.ModelSerializer):

    password = serializers.CharField(
        write_only=True,
        min_length=8
    )

    password2 = serializers.CharField(
        write_only=True
    )

    class Meta:
        model = User

        fields = ['id','email','first_name','last_name','phone','password','password2',]

    def validate(self, attrs):

        if attrs['password'] != attrs['password2']:
            raise serializers.ValidationError({
                'password': 'Passwords do not match'
            })

        return attrs

    def create(self, validated_data):

        validated_data.pop('password2')
        password = validated_data.pop('password')

        user = User.objects.create_user(
            password=password,
            role='CUSTOMER',
            **validated_data
        )

        return user
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):

    username_field = User.USERNAME_FIELD


class UserSerializer(serializers.ModelSerializer):

    class Meta:
        model = User
        fields = ['id', 'email', 'first_name', 'last_name', 'phone', 'role']
        read_only_fields = fields


PHONE_PATTERN = re.compile(r"^\+?[0-9]{7,15}$")


class MeUpdateSerializer(serializers.ModelSerializer):
    """What a logged-in user may change about their own account."""

    # Spaces and dashes are allowed in what the user types; the cleaned number is checked below.
    phone = serializers.CharField(required=False, allow_blank=True, max_length=20)

    class Meta:
        model = User
        fields = ["first_name", "last_name", "phone"]

    def validate_phone(self, value):
        cleaned = re.sub(r"[\s-]", "", value or "")
        if cleaned and not PHONE_PATTERN.match(cleaned):
            raise serializers.ValidationError("Enter a valid phone number, for example 01712345678.")
        return cleaned
