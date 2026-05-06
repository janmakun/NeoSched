using MongoDB.Bson;
using MongoDB.Bson.Serialization.Attributes;

namespace NeoSched.Models
{
    public class Appointment
    {
        [BsonId]
        [BsonRepresentation(BsonType.ObjectId)]
        public string Id { get; set; }

        [BsonElement("patientName")]
        public string PatientName { get; set; }

        [BsonElement("email")]
        public string Email { get; set; }

        [BsonElement("phone")]
        public string Phone { get; set; }

        [BsonElement("service")]
        public string Service { get; set; }

        [BsonElement("apptDate")]
        public string ApptDate { get; set; }

        [BsonElement("apptTime")]
        public string ApptTime { get; set; }

        [BsonElement("status")]
        public string Status { get; set; } = "Pending";

        [BsonElement("patientType")]
        public string PatientType { get; set; }

        [BsonElement("bookedAt")]
        public DateTime BookedAt { get; set; } = DateTime.UtcNow;
    }
}