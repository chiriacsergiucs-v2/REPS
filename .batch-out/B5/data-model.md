`20261231700000_discovery_accept_inquiry.sql`, additive (Task 503). `discovery_inquiries` gains `invitation_id`
(references `consent_invitations`, set to null if the invitation row goes) and the status `accepted`.
`discovery_accept_inquiry` creates the invitation through `consent_create_invitation`; its receipt keeps no token or code.
