using NeoSched.Models;

namespace NeoSched.Interface
{
    public interface IAdminService
    {
        Admin GetByUsername(string username);
        void CreateAdmin(string username, string password, string fullName);
        bool ValidatePassword(string plainPassword, string passwordHash);
    }
}