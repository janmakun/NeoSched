using MongoDB.Driver;
using NeoSched.Interface;
using NeoSched.Models;

namespace NeoSched.Services
{
    public class AppointmentService : IAppointmentService
    {
        private readonly IMongoCollection<Appointment> _appointments;

        public AppointmentService(MongoDbService mongo)
        {
            _appointments = mongo.Database.GetCollection<Appointment>("appointments");
        }

        public void Book(Appointment appointment)
        {
            _appointments.InsertOne(appointment);
        }

        public List<Appointment> GetAll()
        {
            return _appointments.Find(_ => true)
                .SortByDescending(a => a.BookedAt)
                .ToList();
        }

        public List<Appointment> GetByDate(string date)
        {
            return _appointments.Find(a => a.ApptDate == date).ToList();
        }

        public Appointment GetById(string id)
        {
            return _appointments.Find(a => a.Id == id).FirstOrDefault();
        }

        public void UpdateStatus(string id, string status)
        {
            var filter = Builders<Appointment>.Filter.Eq(a => a.Id, id);
            var update = Builders<Appointment>.Update.Set(a => a.Status, status);
            _appointments.UpdateOne(filter, update);
        }

        public List<Appointment> GetByPatientEmail(string email)
        {
            var filter = Builders<Appointment>.Filter.Regex(
                a => a.Email,
                new MongoDB.Bson.BsonRegularExpression(email, "i")  // "i" = case-insensitive
            );

            return _appointments
                .Find(filter)
                .SortByDescending(a => a.BookedAt)
                .ToList();
        }
        public bool IsSlotTaken(string date, string time)
        {
            var filter = Builders<Appointment>.Filter.And(
                Builders<Appointment>.Filter.Eq(a => a.ApptDate, date),
                Builders<Appointment>.Filter.Eq(a => a.ApptTime, time),
                Builders<Appointment>.Filter.Ne(a => a.Status, "Cancelled")
            );
            return _appointments.Find(filter).Any();
        }
        public List<string> GetBookedTimes(string date)
        {
            var filter = Builders<Appointment>.Filter.And(
                Builders<Appointment>.Filter.Eq(a => a.ApptDate, date),
                Builders<Appointment>.Filter.Ne(a => a.Status, "Cancelled")
            );
            return _appointments.Find(filter)
                .Project(a => a.ApptTime)
                .ToList();
        }
    }
}