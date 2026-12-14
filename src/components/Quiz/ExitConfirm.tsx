import { Button } from '../Button/Button';
import { Modal } from '../Modal/Modal';

/** «Leave the session?» confirmation of focus-mode screens. */
export function ExitConfirm({
  title,
  text,
  stayLabel,
  leaveLabel = 'Вийти',
  onStay,
  onLeave,
}: {
  title: string;
  text: string;
  stayLabel: string;
  leaveLabel?: string;
  onStay: () => void;
  onLeave: () => void;
}) {
  return (
    <Modal
      title={title}
      onClose={onStay}
      actions={
        <>
          <Button variant="ghost" onClick={onLeave}>
            {leaveLabel}
          </Button>
          <Button variant="primary" onClick={onStay}>
            {stayLabel}
          </Button>
        </>
      }
    >
      <p>{text}</p>
    </Modal>
  );
}
