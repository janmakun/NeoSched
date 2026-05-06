using MongoDB.Bson;
using MongoDB.Bson.Serialization.Attributes;

namespace NeoSched.Models
{
    public class Credentials
    {
        [BsonId]
        [BsonRepresentation(BsonType.ObjectId)]
        public string _id { get; set; }

        [BsonElement("fullname")]
        public string fullname { get; set; }

        [BsonElement("email")]
        public string email { get; set; }

        [BsonElement("cellphonenumber")]
        public string cellphonenumber { get; set; }

        [BsonElement("dob")]
        public string dob { get; set; }

        [BsonElement("gender")]
        public string gender { get; set; }

        [BsonElement("age")]
        public int age { get; set; }

        [BsonElement("address")]
        public string address { get; set; }

        /// <summary>UTC timestamp set once when the record is first created.</summary>
        [BsonElement("registeredAt")]
        [BsonDateTimeOptions(Kind = DateTimeKind.Utc)]
        public DateTime? RegisteredAt { get; set; }
        [BsonElement("isActive")]
        [BsonDefaultValue(true)]
        public bool IsActive { get; set; } = true;
    }
}