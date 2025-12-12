"""
Этот модуль обрабатывает mapping между исходными именами файлов (с компьютера пользователя)
и именами файлов сервера для сеансов обработки изображений.
"""
import json
import os
from pathlib import Path
from typing import Dict, Optional

class MetadataHandler:
    def __init__(self, sessions_dir: str = "sessions"):
        self.sessions_dir = Path(sessions_dir)
    
    def save_filename_mapping(self, session_id: str, mapping: Dict[str, str]):
        """
        Сохраните mapping между исходными именами файлов и именами сервера для сеанса
        
        Args:
            session_id: Идентификатор сеанса
            mapping: Словарь, сопоставляющий исходные имена файлов с именами файлов сервера
        """
        session_path = self.sessions_dir / session_id
        metadata_path = session_path / "metadata.json"
        
        session_path.mkdir(exist_ok=True)
        
        existing_metadata = {}
        if metadata_path.exists():
            with open(metadata_path, 'r', encoding='utf-8') as f:
                existing_metadata = json.load(f)
        
        existing_metadata['filename_mapping'] = mapping
        
        with open(metadata_path, 'w', encoding='utf-8') as f:
            json.dump(existing_metadata, f, ensure_ascii=False, indent=2)
    
    def get_filename_mapping(self, session_id: str) -> Optional[Dict[str, str]]:
        """
        Получаем соответствие между исходным и серверным именами файлов для сеанса
        
        Args:
            session_id: Идентификатор сеанса
            
        Returns:
            Словарь, сопоставляющий исходные имена файлов с именами файлов сервера, или нет, если не найден
        """
        session_path = self.sessions_dir / session_id
        metadata_path = session_path / "metadata.json"
        
        if not metadata_path.exists():
            return None
        
        with open(metadata_path, 'r', encoding='utf-8') as f:
            metadata = json.load(f)
        
        return metadata.get('filename_mapping', {})
    
    def add_session_info(self, session_id: str, info: Dict):
        """
        Добавьте дополнительную информацию о сеансе в метаданные
        
        Args:
            session_id: Идентификатор сеанса
            info: Словарь с дополнительной информацией о сеансе
        """
        session_path = self.sessions_dir / session_id
        metadata_path = session_path / "metadata.json"
        
        session_path.mkdir(exist_ok=True)
        
        existing_metadata = {}
        if metadata_path.exists():
            with open(metadata_path, 'r', encoding='utf-8') as f:
                existing_metadata = json.load(f)
        
        existing_metadata.update(info)
        
        with open(metadata_path, 'w', encoding='utf-8') as f:
            json.dump(existing_metadata, f, ensure_ascii=False, indent=2)
