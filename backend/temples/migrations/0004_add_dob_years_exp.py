from django.db import migrations, models

class Migration(migrations.Migration):
    dependencies = [
        ("temples", "0003_temple_closing_time_temple_description_and_more"),
    ]

    operations = [
        migrations.AddField(
            model_name="temple",
            name="dob",
            field=models.DateField(blank=True, null=True, help_text="Priest Date of Birth"),
        ),
        migrations.AddField(
            model_name="temple",
            name="years_experience",
            field=models.PositiveIntegerField(blank=True, null=True, help_text="Priest Years of Experience"),
        ),
    ]
