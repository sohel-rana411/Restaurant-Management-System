
from rest_framework import serializers
from accounts.models import User


class AdminUserSerializer(serializers.ModelSerializer):

    password = serializers.CharField(
        write_only=True,
        required=False,
        min_length=8
    )

    class Meta:
        model = User
        
        fields = ["id","email","first_name","last_name","phone","role","password","is_active","date_joined",]
        read_only_fields = ["id", "date_joined"]

    def validate_role(self, value):
        if value not in ["STAFF", "CUSTOMER"]:
            raise serializers.ValidationError(
                "Admin can create Staff or Customer only."
            )
        return value

    def create(self, validated_data):
        password = validated_data.pop("password", None)

        if not password:
            raise serializers.ValidationError({
                "password": "Password is required."
            })

        user = User(**validated_data)
        user.set_password(password)
        user.save()

        return user

    def update(self, instance, validated_data):
        password = validated_data.pop("password", None)

        for attr, value in validated_data.items():
            setattr(instance, attr, value)

        if password:
            instance.set_password(password)

        instance.save()
        return instance
