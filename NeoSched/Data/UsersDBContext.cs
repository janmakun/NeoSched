using Microsoft.Extensions.Options;
using MongoDB.Driver;
using NeoSched.Interface;
using NeoSched.Models;

namespace NeoSched.Data
{
    public class UsersDBContext : INeoSched
    {
        public readonly IMongoDatabase _db;

        public UsersDBContext(IOptions<Settings> options)
        {
            var client = new MongoClient(options.Value.ConnectionString);
            _db = client.GetDatabase(options.Value.Database);
        }

        public IMongoCollection<Credentials> usercollection =>
            _db.GetCollection<Credentials>("user");

        public IEnumerable<Credentials> GetAllUsers()
            => usercollection.Find(_ => true).ToList();

        //public Credentials GetCredentials(string fullname)
        //    => usercollection.Find(m => m.fullname == fullname).FirstOrDefault();
        public Credentials GetCredentials(string fullname)
        {
            var normalizedInput = fullname.Trim().ToLower();
            return usercollection
                .Find(_ => true)
                .ToEnumerable()
                .FirstOrDefault(m =>
                    m.fullname != null &&
                    m.fullname.Trim().ToLower() == normalizedInput);
        }

        public Credentials GetCredentialsByEmail(string email)
            => usercollection
                .Find(m => m.email.ToLower() == email.ToLower())
                .FirstOrDefault();

        /// <summary>
        /// Inserts a new patient. Always stamps RegisteredAt = UtcNow so the
        /// Patient Management table can display the registration date.
        /// </summary>
        public void Create(Credentials credentials)
        {
            // Only stamp if the caller did not already set it
            if (credentials.RegisteredAt == null)
                credentials.RegisteredAt = DateTime.UtcNow;

            usercollection.InsertOne(credentials);
        }

        public void Update(string _id, Credentials credentials)
        {
            var filter = Builders<Credentials>.Filter.Eq(c => c._id, _id);
            var update = Builders<Credentials>.Update
                .Set("fullname", credentials.fullname)
                .Set("email", credentials.email)
                .Set("cellphonenumber", credentials.cellphonenumber)
                .Set("gender", credentials.gender)
                .Set("dob", credentials.dob)
                .Set("age", credentials.age)
                .Set("address", credentials.address)
                .Set("isActive", credentials.IsActive);  // ← add this line
            usercollection.UpdateOne(filter, update);
        }

        public void Delete(string fullname)
        {
            var filter = Builders<Credentials>.Filter.Eq(c => c.fullname, fullname);
            usercollection.DeleteOne(filter);
        }

        /// <summary>Delete by MongoDB _id (safer than by name).</summary>
        public void DeleteById(string id)
        {
            var filter = Builders<Credentials>.Filter.Eq(c => c._id, id);
            usercollection.DeleteOne(filter);
        }

        public List<Credentials> GetAllCredentials()
            => usercollection.Find(_ => true)
                .SortBy(c => c.fullname)
                .ToList();

        public bool ExistsByEmailOrPhone(string email, string phone)
        {
            if (usercollection.Find(c => c.email == email).Any()) return true;
            return usercollection.Find(c => c.cellphonenumber == phone).Any();
        }
        public Credentials GetCredentialsById(string id)
         => usercollection.Find(c => c._id == id).FirstOrDefault();

        public void UpdateActiveStatus(string id, bool isActive)
        {
            var filter = Builders<Credentials>.Filter.Eq(c => c._id, id);
            var update = Builders<Credentials>.Update.Set("isActive", isActive);
            usercollection.UpdateOne(filter, update);
        }
    }
}