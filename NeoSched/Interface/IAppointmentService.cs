using NeoSched.Models;

namespace NeoSched.Interface
{
    public interface IAppointmentService
    {
        void Book(Appointment appointment);
        List<Appointment> GetAll();
        List<Appointment> GetByDate(string date);
        Appointment GetById(string id);
        void UpdateStatus(string id, string status);
        List<Appointment> GetByPatientEmail(string email);
        bool IsSlotTaken(string date, string time);
        List<string> GetBookedTimes(string date);
    }
}