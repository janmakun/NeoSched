using MongoDB.Driver;
using NeoSched.Models;

namespace NeoSched.Interface
{
    public interface INeoSched
    {
        IMongoCollection<Credentials> usercollection { get; }
        IEnumerable<Credentials> GetAllUsers();
        Credentials GetCredentials(string fullname);
        Credentials GetCredentialsByEmail(string email);
        void Create(Credentials credentials);
        void Update(string _id, Credentials credentials);
        void Delete(string fullname);
        void DeleteById(string id);
        List<Credentials> GetAllCredentials();
        bool ExistsByEmailOrPhone(string email, string phone);
        Credentials GetCredentialsById(string id);
        void UpdateActiveStatus(string id, bool isActive);
    }
}