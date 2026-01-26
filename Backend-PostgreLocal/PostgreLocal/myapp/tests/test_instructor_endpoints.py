from django.test import TestCase, Client
from django.urls import reverse
from myapp.models import User, InstructorStudent, Notification

class TestInstructorEndpoints(TestCase):
    def setUp(self):
        self.client = Client()
        # create a student user (legacy model uses password_hash field)
        self.student = User.objects.create(username="student_test", password_hash="s")
        # create an instructor user (role field used by views)
        self.instructor = User.objects.create(username="instructor_test", password_hash="i", role="instructor")

    def test_instructor_register_creates_user(self):
        url = reverse("instructor-register")
        res = self.client.post(
            url,
            data='{"username":"inst_new","password":"pw","full_name":"Inst New"}',
            content_type="application/json"
        )
        # accept 200 or 201 depending on implementation
        self.assertIn(res.status_code, (200, 201))
        self.assertTrue(User.objects.filter(username="inst_new").exists())

    def test_add_student_and_list_students(self):
        # Ensure we can add a student by instructor (using X-User header)
        add_url = reverse("instructor-add-student")
        res = self.client.post(
            add_url,
            data='{"student_username": "%s"}' % self.student.username,
            content_type="application/json",
            HTTP_X_USER=self.instructor.username
        )
        # either created (201) or already linked (200)
        self.assertIn(res.status_code, (200, 201))
        self.assertTrue(InstructorStudent.objects.filter(instructor=self.instructor, student=self.student).exists())

        # Now list students
        list_url = reverse("instructor-students")
        res2 = self.client.get(list_url, HTTP_X_USER=self.instructor.username)
        self.assertEqual(res2.status_code, 200)
        data = res2.json()
        self.assertIn("students", data)
        usernames = [s.get("username") for s in data["students"]]
        self.assertIn(self.student.username, usernames)

    def test_send_feedback_creates_notification(self):
        # make sure link exists
        InstructorStudent.objects.get_or_create(instructor=self.instructor, student=self.student)

        send_url = reverse("instructor-send-feedback")
        payload = {
            "student_username": self.student.username,
            "type": "motivation",
            "message": "Keep going!"
        }
        res = self.client.post(
            send_url,
            data=payload,
            content_type="application/json",
            HTTP_X_USER=self.instructor.username
        )
        self.assertEqual(res.status_code, 200)
        j = res.json()
        self.assertIn("notification_id", j)
        nid = j["notification_id"]
        self.assertTrue(Notification.objects.filter(id=nid).exists())
