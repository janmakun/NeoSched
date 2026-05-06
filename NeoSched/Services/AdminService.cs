using MongoDB.Driver;
using NeoSched.Interface;
using NeoSched.Models;

namespace NeoSched.Services
{
    public class AdminService : IAdminService
    {
        private readonly IMongoCollection<Admin> _admins;

        public AdminService(MongoDbService mongo)
        {
            _admins = mongo.Database.GetCollection<Admin>("admins");
        }

        public Admin GetByUsername(string username)
        {
            var filter = Builders<Admin>.Filter.Regex(
                a => a.Username,
                new MongoDB.Bson.BsonRegularExpression(username, "i")
            );

            return _admins.Find(filter).FirstOrDefault();
        }

        public void CreateAdmin(string username, string password, string fullName)
        {
            var admin = new Admin
            {
                Username = username,
                PasswordHash = BCrypt.Net.BCrypt.HashPassword(password),
                FullName = fullName,
                Role = "admin"
            };
            _admins.InsertOne(admin);
        }

        public bool ValidatePassword(string plainPassword, string passwordHash)
        {
            return BCrypt.Net.BCrypt.Verify(plainPassword, passwordHash);
        }
    }
}