  -- Migration: Create notifications table
  -- Description: Sistema de notificações in-app para o dashboard
  -- Date: 2025-01-14

  -- Create notifications table
  CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pharmacy_id UUID NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    type VARCHAR(50) NOT NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    link VARCHAR(255),
    read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
  );

  -- Create index for faster queries
  CREATE INDEX IF NOT EXISTS idx_notifications_pharmacy_id ON notifications(pharmacy_id);
  CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
  CREATE INDEX IF NOT EXISTS idx_notifications_read ON notifications(read);
  CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON notifications(created_at DESC);

  -- Add RLS (Row Level Security) policies
  ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

  -- Policy: Users can only see notifications from their pharmacy
  CREATE POLICY notifications_select_policy ON notifications
    FOR SELECT
    USING (
      pharmacy_id IN (
        SELECT pharmacy_id
        FROM users
        WHERE id = auth.uid()
      )
    );

  -- Policy: System can insert notifications (via service role)
  CREATE POLICY notifications_insert_policy ON notifications
    FOR INSERT
    WITH CHECK (true);

  -- Policy: Users can update their own notifications (mark as read)
  CREATE POLICY notifications_update_policy ON notifications
    FOR UPDATE
    USING (
      pharmacy_id IN (
        SELECT pharmacy_id
        FROM users
        WHERE id = auth.uid()
      )
    );

  -- Add trigger to update updated_at timestamp
  CREATE OR REPLACE FUNCTION update_notifications_updated_at()
  RETURNS TRIGGER AS $$
  BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
  END;
  $$ LANGUAGE plpgsql;

  CREATE TRIGGER notifications_updated_at_trigger
    BEFORE UPDATE ON notifications
    FOR EACH ROW
    EXECUTE FUNCTION update_notifications_updated_at();

  -- Add comment to table
  COMMENT ON TABLE notifications IS 'Sistema de notificações in-app para alertas, mensagens e eventos do sistema';
  COMMENT ON COLUMN notifications.type IS 'Tipos: repurchase_alert, whatsapp_message, sale, import, system';
  COMMENT ON COLUMN notifications.link IS 'URL opcional para redirecionamento ao clicar na notificação';
