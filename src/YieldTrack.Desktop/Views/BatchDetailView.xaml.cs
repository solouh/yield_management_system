using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Threading;
using YieldTrack.Desktop.ViewModels;

namespace YieldTrack.Desktop.Views;

public partial class BatchDetailView : UserControl
{
    public BatchDetailView()
    {
        InitializeComponent();
        Loaded += (_, _) =>
            Dispatcher.BeginInvoke(new Action(() => PageScroll.ScrollToTop()), DispatcherPriority.Background);
    }

    private void OnYieldDoubleClick(object sender, MouseButtonEventArgs e)
    {
        if (DataContext is BatchDetailViewModel viewModel &&
            YieldGrid.SelectedItem is YieldLineRow row)
        {
            viewModel.EditLineCommand.Execute(row);
        }
    }

    private void OnStageScrimClick(object sender, MouseButtonEventArgs e)
    {
        if (DataContext is BatchDetailViewModel viewModel)
        {
            viewModel.ShowStageDetails = false;
        }
    }
}
