import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";

interface DiscardDialogProps {
  isOpen: boolean;
  onKeep: () => void;
  onDiscard: () => void;
}

export function DiscardDialog({ isOpen, onKeep, onDiscard }: DiscardDialogProps) {
  return (
    <Dialog open={isOpen} onClose={onKeep} role="alertdialog" aria-labelledby="discard-title" aria-describedby="discard-text">
      <DialogTitle id="discard-title">Discard your changes?</DialogTitle>
      <DialogContent>
        <DialogContentText id="discard-text">
          You haven&apos;t downloaded this version of your image. If you leave now, your changes are lost.
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button variant="outlined" onClick={onKeep} autoFocus>Keep editing</Button>
        <Button variant="contained" onClick={onDiscard}>Discard</Button>
      </DialogActions>
    </Dialog>
  );
}
