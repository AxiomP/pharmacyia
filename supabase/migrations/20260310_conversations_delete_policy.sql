-- Permite que usuários deletem conversas da sua própria farmácia
CREATE POLICY "Users can delete conversations in their pharmacy"
  ON conversations FOR DELETE
  USING (pharmacy_id = get_user_pharmacy_id());

-- Permite que usuários deletem mensagens da sua própria farmácia
CREATE POLICY "Users can delete messages in their pharmacy"
  ON messages FOR DELETE
  USING (pharmacy_id = get_user_pharmacy_id());
