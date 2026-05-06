using Microsoft.Extensions.Options;
using MongoDB.Driver;
using NeoSched.Data;

public class MongoDbService
{
    private readonly IMongoDatabase _database;
    public IMongoDatabase Database => _database;
    public MongoDbService(IOptions<Settings> settings)
    {
        var client = new MongoClient(settings.Value.ConnectionString);
        _database = client.GetDatabase(settings.Value.Database);
    }
}