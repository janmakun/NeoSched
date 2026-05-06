using NeoSched.Data;
using NeoSched.Interface;
using NeoSched.Models;
using NeoSched.Services;

var builder = WebApplication.CreateBuilder(args);

builder.Services.Configure<EmailSettings>(
    builder.Configuration.GetSection("EmailSettings"));
builder.Services.AddTransient<IEmailService, EmailService>();
builder.Services.AddSession(options =>
{
    options.IdleTimeout = TimeSpan.FromMinutes(10);
    options.Cookie.HttpOnly = true;
    options.Cookie.IsEssential = true;
});

builder.Services.AddControllersWithViews();
builder.Services.Configure<Settings>(
    options =>
    {
        options.ConnectionString = builder.Configuration["MongoDB:ConnectionString"]!;
        options.Database = builder.Configuration["MongoDB:Database"]!;
    });
builder.Services.AddSingleton<MongoDbService>();
builder.Services.AddSingleton<INeoSched, UsersDBContext>();

builder.Services.AddSingleton<IAdminService, AdminService>();
builder.Services.AddSingleton<IAppointmentService, AppointmentService>();

// Also add cookie auth for admin session
builder.Services.AddAuthentication("AdminCookie")
    .AddCookie("AdminCookie", options =>
    {
        options.LoginPath = "/Admin/Login";
        options.LogoutPath = "/Admin/Logout";
        options.ExpireTimeSpan = TimeSpan.FromHours(8);
        options.Cookie.Name = "NeoSched.AdminAuth";
        // SlidingExpiration keeps the cookie alive while the admin is active
        options.SlidingExpiration = true;
        // Events: force IsPersistent = false so the cookie is a SESSION cookie
        // (deleted when the browser is closed, not written to disk)
        options.Events = new Microsoft.AspNetCore.Authentication.Cookies.CookieAuthenticationEvents
        {
            OnSigningIn = ctx =>
            {
                ctx.Properties.IsPersistent = false;
                return System.Threading.Tasks.Task.CompletedTask;
            }
        };
    });

var app = builder.Build();

if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Home/Error");
    app.UseHsts();
}

app.UseHttpsRedirection();
app.UseStaticFiles();
app.UseRouting();
app.UseAuthentication();
app.UseAuthorization();
app.UseSession();

app.MapControllerRoute(
    name: "default",
    pattern: "{controller=Landing}/{action=Index}/{id?}");

app.Run();