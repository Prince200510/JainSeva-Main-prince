from django.db import migrations, models

class Migration(migrations.Migration):

    dependencies = [
        ("authapp", "0002_otp"),
    ]

    operations = [
        migrations.AddField(
            model_name="customuser",
            name="dob",
            field=models.DateField(blank=True, null=True, help_text="Date of Birth"),
        ),
        migrations.AddField(
            model_name="customuser",
            name="years_experience",
            field=models.PositiveIntegerField(blank=True, null=True, help_text="Years of Experience"),
        ),
        migrations.AddField(
            model_name="customuser",
            name="language",
            field=models.CharField(max_length=50, blank=True, null=True, help_text="Language"),
        ),
    ]
