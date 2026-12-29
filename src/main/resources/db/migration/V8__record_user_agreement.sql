ALTER TABLE users
    ADD COLUMN agreement_version varchar(32),
    ADD COLUMN agreement_accepted_at timestamp with time zone,
    ADD CONSTRAINT users_agreement_acceptance_pair CHECK (
        (agreement_version IS NULL) = (agreement_accepted_at IS NULL)
    );
