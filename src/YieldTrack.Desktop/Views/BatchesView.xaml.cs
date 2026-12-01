using System.Windows.Controls;
using System.Windows.Input;
using YieldTrack.Desktop.ViewModels;

namespace YieldTrack.Desktop.Views;

public partial class BatchesView : UserControl
{
    public BatchesView()
    {
        InitializeComponent();
    }

    private void OnBatchDoubleClick(object sender, MouseButtonEventArgs e)
    {
        if (DataContext is BatchesViewModel viewModel &&
            sender is DataGrid grid &&
            grid.SelectedItem is BatchRow row)
        {
            viewModel.OpenBatchCommand.Execute(row.Id);
        }
    }

    private void OnScrimClick(object sender, MouseButtonEventArgs e)
    {
        if (DataContext is BatchesViewModel viewModel && viewModel.IsNewBatchOpen)
        {
            viewModel.CancelNewBatchCommand.Execute(null);
        }
    }
}
