from django.db import migrations

AMENITIES = [
    "Parking", "Shower", "Locker room", "Changing room", "Washroom",
    "Air conditioning", "Drinking water", "Wi-Fi", "Cardio zone",
    "Free weights", "Personal training", "Group classes", "Steam room",
    "Floodlights", "Coaching", "Equipment rental", "Cafeteria",
    "First aid", "Seating area",
]


def add_amenities(apps, schema_editor):
    Amenity = apps.get_model("marketplace", "Amenity")
    for name in AMENITIES:
        Amenity.objects.get_or_create(name=name)


class Migration(migrations.Migration):

    dependencies = [("marketplace", "0001_initial")]

    operations = [migrations.RunPython(add_amenities, migrations.RunPython.noop)]