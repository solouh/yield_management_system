using CommunityToolkit.Mvvm.ComponentModel;

namespace YieldTrack.Desktop.ViewModels;

public partial class NavItem : ObservableObject
{
    public NavItem(string key, string title, string glyph)
    {
        Key = key;
        Title = title;
        Glyph = glyph;
    }

    public string Key { get; }
    public string Title { get; }
    public string Glyph { get; }

    [ObservableProperty]
    private bool isActive;
}
